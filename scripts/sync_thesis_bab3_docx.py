from __future__ import annotations

import re
import zipfile
from copy import deepcopy
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from xml.etree import ElementTree as ET


W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
XML_NS = "http://www.w3.org/XML/1998/namespace"
ET.register_namespace("w", W_NS)

DOCX_PATH = Path("refrensi/skripsi/skripsi2026docx.docx")
SCHEMA_PATH = Path("packages/database/prisma/schema.prisma")


@dataclass
class FieldDoc:
    name: str
    type_label: str
    constraint: str
    description: str


@dataclass
class TableDoc:
    model_name: str
    table_name: str
    overview: str
    fields: list[FieldDoc]


def qname(local: str) -> str:
    return f"{{{W_NS}}}{local}"


def paragraph_text(paragraph: ET.Element) -> str:
    return "".join(node.text or "" for node in paragraph.findall(".//w:t", NS)).strip()


def set_paragraph_text(paragraph: ET.Element, text: str) -> None:
    ppr = paragraph.find("w:pPr", NS)
    run_template = paragraph.find("w:r", NS)
    run_props = deepcopy(run_template.find("w:rPr", NS)) if run_template is not None else None

    for child in list(paragraph):
        if child.tag != qname("pPr"):
            paragraph.remove(child)

    run = ET.Element(qname("r"))
    if run_props is not None:
        run.append(run_props)

    text_node = ET.Element(qname("t"))
    if text.startswith(" ") or text.endswith(" "):
        text_node.set(f"{{{XML_NS}}}space", "preserve")
    text_node.text = text
    run.append(text_node)

    if ppr is None and len(paragraph):
        paragraph.insert(0, ET.Element(qname("pPr")))
    paragraph.append(run)


def first_cell_paragraph(cell: ET.Element) -> ET.Element:
    paragraph = cell.find("w:p", NS)
    if paragraph is None:
        paragraph = ET.SubElement(cell, qname("p"))
    return paragraph


def set_cell_text(cell: ET.Element, text: str) -> None:
    for child in list(cell):
        if child.tag != qname("tcPr"):
            cell.remove(child)
    paragraph = first_cell_paragraph(cell)
    set_paragraph_text(paragraph, text)


def build_table(template_table: ET.Element, rows: list[list[str]]) -> ET.Element:
    table = deepcopy(template_table)
    tr_nodes = table.findall("w:tr", NS)
    if len(tr_nodes) < 2:
        raise RuntimeError("Table template does not contain enough rows")

    header_template = deepcopy(tr_nodes[0])
    data_template = deepcopy(tr_nodes[1])

    for tr in list(table.findall("w:tr", NS)):
        table.remove(tr)

    for row_index, values in enumerate(rows):
        row = deepcopy(header_template if row_index == 0 else data_template)
        cells = row.findall("w:tc", NS)
        if len(cells) < len(values):
            raise RuntimeError("Table row template does not have enough cells")
        for index, value in enumerate(values):
            set_cell_text(cells[index], value)
        table.append(row)

    return table


def build_paragraph(template: ET.Element, text: str) -> ET.Element:
    paragraph = deepcopy(template)
    set_paragraph_text(paragraph, text)
    return paragraph


def build_blank_paragraph(template: ET.Element) -> ET.Element:
    return deepcopy(template)


def body_paragraph_texts(body: ET.Element) -> list[str]:
    texts: list[str] = []
    for child in body:
        texts.append(paragraph_text(child) if child.tag == qname("p") else "")
    return texts


def find_paragraph_index(body: ET.Element, expected: str) -> int:
    for index, child in enumerate(body):
        if child.tag == qname("p") and paragraph_text(child) == expected:
            return index
    raise RuntimeError(f"Paragraph not found: {expected}")


def find_first_paragraph_starting(body: ET.Element, prefix: str, start: int = 0) -> int:
    for index, child in enumerate(list(body)[start:], start=start):
        if child.tag == qname("p") and paragraph_text(child).startswith(prefix):
            return index
    raise RuntimeError(f"Paragraph starting with '{prefix}' not found")


def parse_schema(schema: str) -> tuple[list[dict[str, Any]], dict[str, list[str]]]:
    enum_map: dict[str, list[str]] = {}
    for enum_name, enum_body in re.findall(r"enum\s+(\w+)\s*\{(.*?)\n\}", schema, re.S):
        values = [line.strip() for line in enum_body.splitlines() if line.strip()]
        enum_map[enum_name] = values

    models: list[dict[str, Any]] = []
    for model_name, model_body in re.findall(r"model\s+(\w+)\s*\{(.*?)\n\}", schema, re.S):
        model_lines = [line.rstrip() for line in model_body.splitlines() if line.strip()]
        table_name = model_name
        fields: list[dict[str, Any]] = []
        relation_meta: dict[str, dict[str, str]] = {}
        table_constraints: list[str] = []

        for raw_line in model_lines:
            line = raw_line.strip()
            if line.startswith("//"):
                continue
            if line.startswith("@@map"):
                match = re.search(r'@@map\("([^"]+)"\)', line)
                if match:
                    table_name = match.group(1)
                continue
            if line.startswith("@@"):
                table_constraints.append(line)
                continue

            code_part = line.split("//", 1)[0].strip()
            parts = code_part.split()
            if len(parts) < 2:
                continue

            field_name, field_type = parts[0], parts[1]
            attrs = code_part[len(field_name) + len(field_type) :].strip()

            relation_match = re.search(
                r"@relation\(fields:\s*\[(\w+)\],\s*references:\s*\[(\w+)\](?:,\s*onDelete:\s*(\w+))?",
                code_part,
            )
            if relation_match:
                fk_field, ref_field, on_delete = relation_match.groups()
                relation_meta[fk_field] = {
                    "target_model": field_type.rstrip("?"),
                    "target_field": ref_field,
                    "on_delete": on_delete or "",
                }

            fields.append({"name": field_name, "type": field_type, "attrs": attrs})

        models.append(
            {
                "model_name": model_name,
                "table_name": table_name,
                "fields": fields,
                "relations": relation_meta,
                "constraints": table_constraints,
            }
        )

    return models, enum_map


def base_type(field_type: str) -> str:
    return field_type.rstrip("?")


def is_scalar_field(field_type: str, enum_map: dict[str, list[str]]) -> bool:
    scalar_types = {"String", "Int", "Boolean", "DateTime", "Json", "Decimal"}
    return base_type(field_type) in scalar_types or base_type(field_type) in enum_map


def db_type_label(field: dict[str, Any], enum_map: dict[str, list[str]]) -> str:
    field_type = base_type(field["type"])
    attrs = field["attrs"]
    if field_type == "String":
        varchar = re.search(r"@db\.VarChar\((\d+)\)", attrs)
        if varchar:
            return f"VARCHAR({varchar.group(1)})"
        if "@db.Text" in attrs:
            return "TEXT"
        return "VARCHAR"
    if field_type == "Int":
        return "INT"
    if field_type == "Boolean":
        return "BOOLEAN"
    if field_type == "DateTime":
        return "DATETIME"
    if field_type == "Json":
        return "JSON"
    if field_type == "Decimal":
        decimal = re.search(r"@db\.Decimal\((\d+),\s*(\d+)\)", attrs)
        if decimal:
            return f"DECIMAL({decimal.group(1)},{decimal.group(2)})"
        return "DECIMAL"
    if field_type in enum_map:
        enum_values = ", ".join(f"'{value}'" for value in enum_map[field_type])
        return f"ENUM({enum_values})"
    return field_type


def format_default(raw_default: str) -> str:
    value = raw_default.strip()
    if value == "now()":
        return "CURRENT_TIMESTAMP"
    if value in {"true", "false"}:
        return value.upper()
    if value.startswith('"') and value.endswith('"'):
        return value
    return value


def extract_default(attrs: str) -> str | None:
    marker = "@default("
    start = attrs.find(marker)
    if start == -1:
        return None

    depth = 0
    content: list[str] = []
    for char in attrs[start + len(marker) :]:
        if char == "(":
            depth += 1
            content.append(char)
            continue
        if char == ")":
            if depth == 0:
                return "".join(content).strip()
            depth -= 1
            content.append(char)
            continue
        content.append(char)
    return None


def field_constraint(
    field: dict[str, Any],
    model: dict[str, Any],
    model_by_name: dict[str, dict[str, Any]],
) -> str:
    attrs = field["attrs"]
    constraints: list[str] = []
    if "@id" in attrs:
        constraints.append("PRIMARY KEY")
    if not field["type"].endswith("?"):
        constraints.append("NOT NULL")
    if "@unique" in attrs:
        constraints.append("UNIQUE")

    default_value = extract_default(attrs)
    if default_value is not None:
        constraints.append(f"DEFAULT {format_default(default_value)}")
    if "@updatedAt" in attrs:
        constraints.append("AUTO UPDATE")

    relation = model["relations"].get(field["name"])
    if relation:
        target_model = model_by_name[relation["target_model"]]
        relation_text = f"FOREIGN KEY -> {target_model['table_name']}.{relation['target_field']}"
        if relation["on_delete"]:
            relation_text += f", ON DELETE {relation['on_delete'].upper()}"
        constraints.append(relation_text)

    return ", ".join(constraints) if constraints else "-"


FIELD_DESCRIPTIONS = {
    "id": "Identitas unik record.",
    "name": "Nama utama entitas.",
    "email": "Alamat email pengguna.",
    "emailVerified": "Status verifikasi email.",
    "image": "URL gambar profil pengguna.",
    "createdAt": "Waktu pembuatan data.",
    "updatedAt": "Waktu pembaruan data terakhir.",
    "userId": "Referensi ke pengguna terkait.",
    "token": "Token sesi autentikasi.",
    "expiresAt": "Batas waktu kedaluwarsa data.",
    "ipAddress": "Alamat IP saat sesi dibuat.",
    "userAgent": "Informasi perangkat atau browser pengguna.",
    "accountId": "Identitas akun pada provider autentikasi.",
    "providerId": "Nama provider autentikasi.",
    "accessToken": "Token akses dari provider autentikasi.",
    "refreshToken": "Token refresh dari provider autentikasi.",
    "accessTokenExpiresAt": "Waktu kedaluwarsa access token.",
    "refreshTokenExpiresAt": "Waktu kedaluwarsa refresh token.",
    "scope": "Ruang lingkup akses OAuth.",
    "idToken": "ID token dari provider autentikasi.",
    "password": "Password yang telah di-hash untuk login lokal.",
    "identifier": "Identitas yang diverifikasi, seperti email.",
    "value": "Token atau kode verifikasi.",
    "activeVersionId": "Versi akademik yang sedang aktif di aplikasi.",
    "defaultOptimizationPreset": "Preset optimasi bawaan.",
    "askOptimizationPresetBeforeStart": "Penanda apakah preset ditanyakan sebelum optimasi dijalankan.",
    "optimizationAdvancedOverrides": "Konfigurasi override lanjutan optimasi dalam format JSON.",
    "integrationApiKeyHash": "Hash API key integrasi.",
    "integrationApiKeyPrefix": "Prefix API key integrasi.",
    "integrationApiKeyLastFour": "Empat karakter terakhir API key.",
    "integrationApiKeyCreatedAt": "Waktu pembuatan API key integrasi.",
    "integrationApiKeyLastUsedAt": "Waktu terakhir API key digunakan.",
    "academicYear": "Tahun akademik dalam format teks.",
    "semesterType": "Jenis semester aktif.",
    "isActive": "Status aktif data pada sistem.",
    "code": "Kode unik entitas.",
    "createdBy": "Pengguna yang membuat data.",
    "updatedBy": "Pengguna yang terakhir memperbarui data.",
    "versionId": "Referensi ke versi akademik.",
    "audienceSignature": "Penanda kombinasi audiens kelas yang dilayani mata kuliah.",
    "kelas": "Label kelas perkuliahan.",
    "sks": "Jumlah satuan kredit semester.",
    "jenis": "Kategori mata kuliah.",
    "peserta": "Jumlah peserta mata kuliah.",
    "classType": "Kategori kelas pagi atau sore.",
    "shouldOnTheLab": "Penanda kebutuhan ruang laboratorium.",
    "prodiId": "Referensi ke program studi.",
    "location": "Lokasi kampus atau gedung ruangan.",
    "type": "Tipe data atau kategori utama entitas.",
    "capacity": "Kapasitas maksimum ruangan.",
    "lecturerId": "Referensi ke dosen terkait.",
    "day": "Hari pelaksanaan atau preferensi.",
    "startSlot": "Slot waktu mulai berbasis indeks jadwal.",
    "endSlot": "Slot waktu selesai berbasis indeks jadwal.",
    "courseId": "Referensi ke mata kuliah terkait.",
    "roomId": "Referensi ke ruangan terkait.",
    "position": "Urutan dosen pengampu pada satu mata kuliah.",
    "className": "Nama kelas pada distribusi prodi.",
    "sortOrder": "Urutan tampilan kelas.",
    "courseCode": "Kode mata kuliah asal data impor.",
    "lecturerCode": "Kode dosen asal data impor.",
    "roomCode": "Kode ruangan asal data impor.",
    "duration": "Durasi perkuliahan dalam jumlah slot.",
    "startTime": "Jam mulai dalam format teks.",
    "endTime": "Jam selesai dalam format teks.",
    "isOptimized": "Penanda bahwa jadwal berasal dari proses optimasi.",
    "isManualEdit": "Penanda bahwa jadwal pernah diedit manual.",
    "optimizationId": "Referensi ke hasil optimasi yang menghasilkan jadwal.",
    "conflictInfo": "Detail konflik jadwal dalam format JSON.",
    "algorithmType": "Jenis algoritma optimasi yang digunakan.",
    "parameters": "Parameter optimasi dalam format JSON.",
    "initialCost": "Nilai cost sebelum optimasi.",
    "finalCost": "Nilai cost akhir setelah optimasi.",
    "improvement": "Persentase atau nilai peningkatan hasil optimasi.",
    "hardViolations": "Jumlah pelanggaran hard constraint.",
    "softViolations": "Jumlah pelanggaran soft constraint.",
    "executionTime": "Durasi eksekusi proses dalam milidetik.",
    "iterations": "Jumlah iterasi yang dijalankan.",
    "status": "Status proses pada sistem.",
    "errorMessage": "Pesan galat jika proses gagal.",
    "convergenceIteration": "Iterasi saat solusi mulai stabil.",
    "totalReheats": "Jumlah total reheating selama optimasi.",
    "acceptedMoves": "Jumlah move yang diterima.",
    "rejectedMoves": "Jumlah move yang ditolak.",
    "avgIterationTime": "Rata-rata waktu per iterasi.",
    "peakMemoryUsage": "Penggunaan memori puncak.",
    "finalTemperature": "Temperatur akhir proses Simulated Annealing.",
    "canceledAt": "Waktu pembatalan proses.",
    "canceledBy": "Identitas pembatal proses.",
    "jobId": "Referensi ke antrean pekerjaan optimasi.",
    "iteration": "Nomor iterasi.",
    "cost": "Nilai cost pada iterasi tersebut.",
    "bestCost": "Nilai cost terbaik yang telah dicapai.",
    "temperature": "Temperatur pada iterasi tersebut.",
    "tabuHits": "Jumlah penolakan karena tabu list.",
    "tabuSize": "Ukuran tabu list aktif.",
    "tabuListSize": "Ukuran tabu list legacy untuk kebutuhan visualisasi.",
    "isReheating": "Penanda apakah reheating terjadi pada iterasi ini.",
    "deltaCost": "Perubahan cost dibanding iterasi sebelumnya.",
    "coolingRate": "Laju pendinginan yang digunakan.",
    "acceptanceProb": "Probabilitas penerimaan solusi yang lebih buruk.",
    "stagnationCount": "Jumlah iterasi stagnan berturut-turut.",
    "phase": "Fase proses optimasi yang sedang berjalan.",
    "operatorName": "Nama operator neighborhood.",
    "attempts": "Jumlah percobaan operator atau job.",
    "improvements": "Jumlah perbaikan yang dihasilkan operator.",
    "accepted": "Jumlah hasil operator yang diterima.",
    "successRate": "Persentase keberhasilan operator.",
    "constraintType": "Jenis constraint yang dilanggar.",
    "constraintName": "Nama constraint yang dilanggar.",
    "description": "Deskripsi tambahan.",
    "penalty": "Bobot penalti pelanggaran constraint.",
    "jobName": "Nama pekerjaan optimasi.",
    "data": "Payload konfigurasi job dalam format JSON.",
    "progress": "Persentase progres job.",
    "progressData": "Detail progres job dalam format JSON.",
    "errorStack": "Stack trace galat proses.",
    "startedAt": "Waktu mulai proses.",
    "completedAt": "Waktu selesai proses.",
    "failedAt": "Waktu kegagalan proses.",
    "maxAttempts": "Batas maksimum percobaan job.",
    "metadata": "Metadata tambahan dalam format JSON.",
    "lastReadAt": "Waktu terakhir notifikasi dibaca.",
}


TABLE_OVERVIEWS = {
    "users": "Tabel users menyimpan identitas akun yang dapat mengakses sistem. Tabel ini menjadi pusat relasi untuk autentikasi, audit trail, hasil optimasi, dan notifikasi pengguna.",
    "sessions": "Tabel sessions menyimpan data sesi login pengguna. Data pada tabel ini dipakai untuk mempertahankan autentikasi dan melacak konteks akses pengguna.",
    "accounts": "Tabel accounts menyimpan akun autentikasi yang terhubung dengan setiap pengguna, baik untuk OAuth maupun login lokal. Tabel ini memperluas mekanisme login tanpa menggandakan data pada tabel users.",
    "verifications": "Tabel verifications menyimpan token verifikasi beserta masa berlakunya. Tabel ini dipakai dalam proses verifikasi identitas pengguna.",
    "app_settings": "Tabel app_settings menyimpan konfigurasi global aplikasi. Tabel ini menghubungkan versi akademik aktif dan preferensi optimasi tingkat sistem.",
    "academic_versions": "Tabel academic_versions menyimpan konteks periode akademik yang dipakai sistem. Banyak data master dan data jadwal dipisahkan berdasarkan versi ini agar histori tiap semester tetap terjaga.",
    "program_studi": "Tabel program_studi menyimpan data program studi. Tabel ini dipakai sebagai referensi untuk dosen dan distribusi kelas mata kuliah.",
    "courses": "Tabel courses menyimpan data mata kuliah per versi akademik. Distribusi mata kuliah ke program studi tidak disimpan langsung pada tabel ini, tetapi direpresentasikan melalui tabel course_classes.",
    "lecturers": "Tabel lecturers menyimpan data dosen per versi akademik. Setiap dosen terhubung ke satu program studi sebagai homebase dan dapat memiliki banyak constraint maupun jadwal.",
    "rooms": "Tabel rooms menyimpan data ruangan per versi akademik. Informasi lokasi, tipe, kapasitas, dan status aktif ruangan dipakai pada proses penyusunan jadwal.",
    "lecturer_unavailabilities": "Tabel lecturer_unavailabilities menyimpan periode waktu ketika dosen tidak tersedia mengajar. Tabel ini menggantikan pendekatan hari riset tunggal dengan model slot waktu yang lebih rinci.",
    "course_lecturers": "Tabel course_lecturers merupakan tabel junction antara mata kuliah dan dosen. Tabel ini juga menyimpan urutan dosen pengampu melalui field position.",
    "course_rooms": "Tabel course_rooms merupakan tabel junction antara mata kuliah dan ruangan yang diizinkan. Tabel ini dipakai untuk membatasi pilihan ruangan yang valid bagi mata kuliah tertentu.",
    "course_classes": "Tabel course_classes menyimpan distribusi kelas mata kuliah ke program studi. Struktur ini menggantikan kebutuhan menyimpan prodi langsung pada tabel courses.",
    "schedule_entries": "Tabel schedule_entries menyimpan hasil penempatan jadwal kuliah, baik dari optimasi maupun intervensi manual. Tabel ini menjadi representasi jadwal final yang dibaca aplikasi.",
    "optimization_results": "Tabel optimization_results menyimpan ringkasan setiap eksekusi optimasi. Selain metrik kualitas solusi, tabel ini juga menyimpan parameter, performa, dan hubungan ke job antrean.",
    "optimization_iterations": "Tabel optimization_iterations menyimpan data rinci setiap iterasi optimasi. Data ini dipakai untuk monitoring real-time, evaluasi performa, dan visualisasi konvergensi algoritma.",
    "optimization_operator_stats": "Tabel optimization_operator_stats menyimpan statistik performa setiap operator neighborhood pada satu proses optimasi. Informasi ini berguna untuk analisis efektivitas operator.",
    "optimization_violations": "Tabel optimization_violations menyimpan daftar pelanggaran constraint yang ditemukan selama optimasi. Tabel ini membantu analisis mengapa suatu solusi belum sepenuhnya optimal.",
    "optimization_jobs": "Tabel optimization_jobs menyimpan antrean dan status pekerjaan optimasi. Tabel ini memisahkan manajemen job dari ringkasan hasil optimasi.",
    "activity_logs": "Tabel activity_logs menyimpan jejak aktivitas penting pada sistem, seperti autentikasi, perubahan data, dan kejadian optimasi. Tabel ini mendukung audit dan observabilitas aplikasi.",
    "notification_cursors": "Tabel notification_cursors menyimpan posisi baca notifikasi per pengguna. Tabel ini dipakai agar aplikasi dapat menandai notifikasi yang sudah dibaca.",
}


def describe_field(field_name: str) -> str:
    return FIELD_DESCRIPTIONS.get(field_name, f"Menyimpan informasi {field_name}.")


def build_table_docs() -> list[TableDoc]:
    schema = SCHEMA_PATH.read_text()
    models, enum_map = parse_schema(schema)
    model_by_name = {model["model_name"]: model for model in models}
    table_docs: list[TableDoc] = []

    for model in models:
        rows: list[FieldDoc] = []
        for field in model["fields"]:
            if not is_scalar_field(field["type"], enum_map):
                continue
            rows.append(
                FieldDoc(
                    name=field["name"],
                    type_label=db_type_label(field, enum_map),
                    constraint=field_constraint(field, model, model_by_name),
                    description=describe_field(field["name"]),
                )
            )

        overview = TABLE_OVERVIEWS[model["table_name"]]
        table_docs.append(
            TableDoc(
                model_name=model["model_name"],
                table_name=model["table_name"],
                overview=overview,
                fields=rows,
            )
        )

    return table_docs


def replace_body_range(body: ET.Element, start: int, end: int, new_nodes: list[ET.Element]) -> None:
    current_nodes = list(body)
    anchor = current_nodes[end + 1]
    for index in range(end, start - 1, -1):
        body.remove(current_nodes[index])
    insert_at = list(body).index(anchor)
    for offset, node in enumerate(new_nodes):
        body.insert(insert_at + offset, node)


def update_docx() -> None:
    table_docs = build_table_docs()

    with zipfile.ZipFile(DOCX_PATH) as source_zip:
        xml_bytes = source_zip.read("word/document.xml")
        root = ET.fromstring(xml_bytes)
        body = root.find("w:body", NS)
        if body is None:
            raise RuntimeError("word/document.xml does not contain a body element")

        database_index = find_paragraph_index(body, "3.5Pembuatan Database")
        next_section_index = find_paragraph_index(
            body, "3.6Karakteristik Dataset, pemodelan dan Preset Uji Penelitian"
        )
        first_heading_index = find_first_paragraph_starting(body, "a. Tabel ", start=database_index)
        first_caption_index = find_first_paragraph_starting(body, "Tabel 3.", start=first_heading_index)

        heading_template = deepcopy(body[first_heading_index])
        caption_template = deepcopy(body[first_caption_index])
        table_template = deepcopy(list(body)[first_caption_index + 1])
        blank_template = deepcopy(list(body)[first_caption_index + 2])
        description_template = deepcopy(list(body)[first_caption_index + 3])

        daftar_tabel_index = find_paragraph_index(body, "DAFTAR TABEL")
        bab1_index = find_paragraph_index(body, "BAB 1PENDAHULUAN")
        list_entry_index = daftar_tabel_index + 1
        while paragraph_text(body[list_entry_index]) == "":
            list_entry_index += 1
        list_entry_template = deepcopy(body[list_entry_index])

        bab34_nodes: list[ET.Element] = []
        alphabet = "abcdefghijklmnopqrstuvwxyz"
        for index, table_doc in enumerate(table_docs, start=2):
            letter = alphabet[index - 2]
            heading_text = f"{letter}. Tabel {table_doc.table_name}"
            caption_text = f"Tabel 3.{index} Tabel {table_doc.table_name}"
            rows = [["Nama Kolom", "Tipe Data", "Constraint", "Keterangan"]]
            rows.extend(
                [field.name, field.type_label, field.constraint, field.description]
                for field in table_doc.fields
            )
            bab34_nodes.extend(
                [
                    build_paragraph(heading_template, heading_text),
                    build_paragraph(caption_template, caption_text),
                    build_table(table_template, rows),
                    build_blank_paragraph(blank_template),
                    build_paragraph(description_template, table_doc.overview),
                ]
            )
            if index != len(table_docs) + 1:
                bab34_nodes.append(build_blank_paragraph(blank_template))

        replace_body_range(body, first_heading_index, next_section_index - 1, bab34_nodes)

        daftar_table_nodes = [
            build_paragraph(list_entry_template, "Tabel 2.1 Ringkasan Penelitian Terdahulu"),
            build_paragraph(list_entry_template, "Tabel 3.1 Daftar Kebutuhan Fungsional"),
        ]
        daftar_table_nodes.extend(
            build_paragraph(list_entry_template, f"Tabel 3.{index} Tabel {table_doc.table_name}")
            for index, table_doc in enumerate(table_docs, start=2)
        )
        daftar_table_nodes.append(build_blank_paragraph(blank_template))
        replace_body_range(body, daftar_tabel_index + 1, bab1_index - 1, daftar_table_nodes)

        updated_xml = ET.tostring(root, encoding="utf-8", xml_declaration=True)

        temp_path = DOCX_PATH.with_suffix(".tmp.docx")
        with zipfile.ZipFile(temp_path, "w") as target_zip:
            for item in source_zip.infolist():
                data = updated_xml if item.filename == "word/document.xml" else source_zip.read(item.filename)
                target_zip.writestr(item, data)

    temp_path.replace(DOCX_PATH)


if __name__ == "__main__":
    NS = {"w": W_NS}
    update_docx()
