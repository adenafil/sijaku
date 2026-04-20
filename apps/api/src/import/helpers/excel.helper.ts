import { BadRequestException } from '@nestjs/common';
import * as XLSX from 'xlsx';

export interface ExcelRow {
  [key: string]: any;
}

export function parseExcelFile(buffer: Buffer): ExcelRow[] {
  try {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    if (!sheet) {
      throw new BadRequestException('Excel file is empty or invalid');
    }

    const data = XLSX.utils.sheet_to_json(sheet);

    if (!data || data.length === 0) {
      throw new BadRequestException('Excel sheet is empty');
    }

    return data as ExcelRow[];
  } catch (error) {
    if (error instanceof BadRequestException) {
      throw error;
    }
    throw new BadRequestException(
      `Failed to parse Excel file: ${error.message}`,
    );
  }
}

export function parseDay(day: string): string {
  const dayMap: Record<string, string> = {
    monday: 'SENIN',
    tuesday: 'SELASA',
    wednesday: 'RABU',
    thursday: 'KAMIS',
    friday: 'JUMAT',
    saturday: 'SABTU',
    sunday: 'MINGGU',
    senin: 'SENIN',
    selasa: 'SELASA',
    rabu: 'RABU',
    kamis: 'KAMIS',
    jumat: 'JUMAT',
    sabtu: 'SABTU',
    minggu: 'MINGGU',
  };
  return dayMap[day?.toLowerCase().trim()] || day?.toUpperCase();
}

export function parsePreferredTime(
  timeStr: string,
): Array<{ day: string; startSlot: number; endSlot: number }> {
  const times: Array<{ day: string; startSlot: number; endSlot: number }> = [];

  if (!timeStr) return times;

  const entries = timeStr.split(',');
  for (const entry of entries) {
    const match = entry
      .trim()
      .match(/(\d{2})\.(\d{2})\s*-\s*(\d{2})\.(\d{2})\s+(\w+)/i);
    if (match) {
      const [, startHour, startMin, endHour, endMin, day] = match;
      const startMinutes = parseInt(startHour) * 60 + parseInt(startMin);
      const endMinutes = parseInt(endHour) * 60 + parseInt(endMin);
      const firstSlotMinutes = 7 * 60 + 30;
      const slotDuration = 50;

      const startSlot =
        Math.floor((startMinutes - firstSlotMinutes) / slotDuration) + 1;
      const endSlot =
        Math.floor((endMinutes - firstSlotMinutes) / slotDuration) + 1;

      times.push({
        day: parseDay(day),
        startSlot: Math.max(1, startSlot),
        endSlot: Math.min(11, endSlot),
      });
    }
  }

  return times;
}

export function parseRoomType(type: string): string {
  const typeMap: Record<string, string> = {
    theory: 'THEORY',
    lab_multimedia: 'LAB_MULTIMEDIA',
    'lab multimedia': 'LAB_MULTIMEDIA',
    lab: 'LAB_MULTIMEDIA',
    laboratory: 'LAB_MULTIMEDIA',
  };
  return typeMap[type?.toLowerCase().trim()] || 'THEORY';
}

export function parseCourseType(type: string): string {
  const normalized = type?.toLowerCase().trim();
  return normalized === 'wajib' ? 'WAJIB' : 'PILIHAN';
}

export function parseClassType(type: string): string {
  const normalized = type?.toLowerCase().trim();
  return normalized === 'sore' ? 'SORE' : 'PAGI';
}

export function parseLabFlag(value: unknown): boolean {
  if (typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'number') {
    if (value === 1) return true;
    if (value === 0) return false;
  }

  const normalized = String(value ?? '')
    .toLowerCase()
    .trim();

  if (!normalized) {
    return false;
  }

  if (['yes', 'true', '1', 'ya'].includes(normalized)) {
    return true;
  }

  if (['no', 'false', '0', 'tidak'].includes(normalized)) {
    return false;
  }

  throw new Error(
    'should_on_the_lab must use yes/no, true/false, 1/0, or ya/tidak',
  );
}

export function normalizeProdiName(name: string): string {
  if (!name) return '';

  const normalized = name.toLowerCase().trim();

  const mappings: Record<string, string> = {
    management: 'Manajemen',
    manajemen: 'Manajemen',
    'magister management': 'Magister Manajemen',
    'magister manajemen': 'Magister Manajemen',
    akuntansi: 'Akuntansi',
    akuntanasi: 'Akuntansi',
    'ekonomi syariah': 'Ekonomi Syariah',
    'manajemen rekayasa': 'Manajemen Rekayasa',
    'manajemen rekayasa industri': 'Manajemen Rekayasa',
    'manajemen rekayasa (mr)': 'Manajemen Rekayasa',
    mr: 'Manajemen Rekayasa',
    'teknik logistik': 'Teknik Logistik',
    'teknik kimia': 'Teknik Kimia',
    'teknologi industri pertanian': 'Teknologi Industri Pertanian',
    'desain komunikasi visual': 'Desain Komunikasi Visual',
    dkv: 'Desain Komunikasi Visual',
    'teknik industri': 'Teknik Industri',
    informatika: 'Informatika',
    'sistem informasi': 'Sistem Informasi',
    'teknik elektro': 'Teknik Elektro',
    'teknik mesin': 'Teknik Mesin',
    'teknik sipil': 'Teknik Sipil',
    lb: 'Luar Biasa',
  };

  if (mappings[normalized]) {
    return mappings[normalized];
  }

  for (const [key, value] of Object.entries(mappings)) {
    if (normalized.includes(key)) {
      return value;
    }
  }

  return name.replace(
    /\w\S*/g,
    (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase(),
  );
}

export function parseKelasToClasses(kelasStr: string): string[] {
  if (!kelasStr) return [];

  return kelasStr
    .split(',')
    .map((c) => c.trim())
    .filter((c) => c.length > 0);
}

/**
 * Get field value from Excel row with case-insensitive matching
 * Handles variations like: sks, SKS, Sks, kodeMatakuliah, Kode_Matakuliah, etc.
 */
export function getFieldValue(row: ExcelRow, ...fieldNames: string[]): any {
  for (const name of fieldNames) {
    // Try exact match first
    if (row[name] !== undefined && row[name] !== null && row[name] !== '') {
      return row[name];
    }

    // Try case-insensitive match
    const lowerName = name.toLowerCase();
    for (const key of Object.keys(row)) {
      if (
        key.toLowerCase() === lowerName &&
        row[key] !== undefined &&
        row[key] !== null &&
        row[key] !== ''
      ) {
        return row[key];
      }
    }

    // Try snake_case to camelCase conversion
    const snakeToCamel = name.replace(
      /[A-Z]/g,
      (letter) => `_${letter.toLowerCase()}`,
    );
    if (
      row[snakeToCamel] !== undefined &&
      row[snakeToCamel] !== null &&
      row[snakeToCamel] !== ''
    ) {
      return row[snakeToCamel];
    }

    // Try camelCase to snake_case conversion
    const camelToSnake = name.replace(/_([a-z])/g, (_, letter) =>
      letter.toUpperCase(),
    );
    if (
      row[camelToSnake] !== undefined &&
      row[camelToSnake] !== null &&
      row[camelToSnake] !== ''
    ) {
      return row[camelToSnake];
    }
  }

  return undefined;
}

/**
 * Normalize Excel row keys to lowercase for consistent access
 */
export function normalizeRowKeys(row: ExcelRow): ExcelRow {
  const normalized: ExcelRow = {};
  for (const [key, value] of Object.entries(row)) {
    normalized[key.toLowerCase()] = value;
  }
  return normalized;
}

export function generateExcelBuffer(
  data: any[],
  sheetName: string = 'Data',
  headers?: string[],
): Buffer {
  const worksheet = XLSX.utils.json_to_sheet(data, headers ? { header: headers } : undefined);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}
