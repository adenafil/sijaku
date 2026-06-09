/**
 * Database Seeder for SIJAKU
 * Seeds two academic versions from UISI Excel files with shared multi-prodi courses.
 */

import { config } from 'dotenv';
config();

import * as XLSX from 'xlsx';
import { join } from 'path';
import { SemesterType } from '@prisma/client';
import { getPrisma } from '../src/client';

let prisma: Awaited<ReturnType<typeof getPrisma>>;

const DATASETS = [
  {
    filePath: join(process.cwd(), '../../apps/worker/src/data_uisi20252026Ganjil.xlsx'),
    academicYear: '2025/2026',
    semesterType: SemesterType.GANJIL,
  },
  {
    filePath: join(process.cwd(), '../../apps/worker/src/data_uisi20252026Genap.xlsx'),
    academicYear: '2025/2026',
    semesterType: SemesterType.GENAP,
  },
] as const;

const ACTIVE_SEMESTER_TYPE = SemesterType.GENAP;
const ADMIN_EMAIL = 'admin@uisi.ac.id';
const ADMIN_PASSWORD = 'admin123';

type WorkbookRows = {
  rooms: any[];
  lecturers: any[];
  courses: any[];
};

type DatasetConfig = (typeof DATASETS)[number];

type AudienceMember = {
  className: string;
  prodiCode: string;
};

function loadDataFromExcel(filePath: string): WorkbookRows {
  console.log(`📂 Loading data from Excel: ${filePath}`);

  const workbook = XLSX.readFile(filePath);
  const roomsSheet = workbook.Sheets['ruangan'];
  const lecturersSheet = workbook.Sheets['dosen'];
  const coursesSheet = workbook.Sheets['kebutuhan_kelas'];

  if (!roomsSheet) throw new Error('Excel file must contain a "ruangan" sheet');
  if (!lecturersSheet) throw new Error('Excel file must contain a "dosen" sheet');
  if (!coursesSheet) throw new Error('Excel file must contain a "kebutuhan_kelas" sheet');

  const rooms = XLSX.utils.sheet_to_json(roomsSheet);
  const lecturers = XLSX.utils.sheet_to_json(lecturersSheet);
  const courses = XLSX.utils.sheet_to_json(coursesSheet);

  console.log('✅ Data loaded successfully!');
  console.log(`   Rooms: ${rooms.length}`);
  console.log(`   Lecturers: ${lecturers.length}`);
  console.log(`   Courses: ${courses.length}`);
  console.log('');

  return { rooms, lecturers, courses };
}

function parseDay(day: string): string {
  const dayMap: Record<string, string> = {
    Monday: 'MONDAY',
    Tuesday: 'TUESDAY',
    Wednesday: 'WEDNESDAY',
    Thursday: 'THURSDAY',
    Friday: 'FRIDAY',
    Saturday: 'SATURDAY',
    Sunday: 'SUNDAY',
    Senin: 'MONDAY',
    Selasa: 'TUESDAY',
    Rabu: 'WEDNESDAY',
    Kamis: 'THURSDAY',
    Jumat: 'FRIDAY',
    Sabtu: 'SATURDAY',
    Minggu: 'SUNDAY',
  };

  return dayMap[day] || day.toUpperCase();
}

function normalizeProdiName(name: string): string {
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

  return name.replace(/\w\S*/g, (txt) =>
    txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase(),
  );
}

function splitMultiValue(value: unknown): string[] {
  return String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseCourseLecturerCodes(value: unknown): string[] {
  return splitMultiValue(value);
}

function parseProdiNames(value: unknown): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  splitMultiValue(value).forEach((item) => {
    const normalized = normalizeProdiName(item);
    if (!normalized) return;
    const key = normalized.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(normalized);
  });

  return result;
}

function getProdiCode(normalizedName: string): string {
  const codeMap: Record<string, string> = {
    'Magister Manajemen': 'MM',
    Akuntansi: 'AK',
    'Ekonomi Syariah': 'ES',
    Manajemen: 'MG',
    'Manajemen Rekayasa': 'MR',
    'Teknik Kimia': 'TK',
    'Teknik Logistik': 'TL',
    'Teknologi Industri Pertanian': 'TIP',
    'Desain Komunikasi Visual': 'DKV',
    Informatika: 'IF',
    'Sistem Informasi': 'SI',
    'Luar Biasa': 'LB',
  };

  return codeMap[normalizedName] || normalizedName.substring(0, 3).toUpperCase();
}

const SLOT_TIME_RANGES = [
  { start: '07.30', end: '08.20' },
  { start: '08.20', end: '09.10' },
  { start: '09.10', end: '10.00' },
  { start: '10.00', end: '10.50' },
  { start: '10.50', end: '11.40' },
  { start: '11.40', end: '12.30' },
  { start: '12.30', end: '13.20' },
  { start: '13.20', end: '14.10' },
  { start: '14.10', end: '15.00' },
  { start: '15.00', end: '15.30' },
  { start: '15.30', end: '16.20' },
  { start: '16.20', end: '17.00' },
  { start: '17.10', end: '18.00' },
  { start: '18.00', end: '18.30' },
  { start: '18.30', end: '19.20' },
  { start: '19.20', end: '20.10' },
  { start: '20.10', end: '21.00' },
] as const;

function timeLabelToMinutes(value: string): number {
  const [hours, minutes] = value.split('.').map(Number);
  return hours * 60 + minutes;
}

function findSlotContainingStart(minutes: number): number | null {
  const index = SLOT_TIME_RANGES.findIndex((slot) => {
    const start = timeLabelToMinutes(slot.start);
    const end = timeLabelToMinutes(slot.end);
    return minutes >= start && minutes < end;
  });

  return index === -1 ? null : index + 1;
}

function findSlotContainingEnd(minutes: number): number | null {
  const index = SLOT_TIME_RANGES.findIndex((slot) => {
    const start = timeLabelToMinutes(slot.start);
    const end = timeLabelToMinutes(slot.end);
    return minutes > start && minutes <= end;
  });

  return index === -1 ? null : index + 1;
}

function parseUnavailability(timeStr: string) {
  const times: Array<{ day: string; startSlot: number; endSlot: number }> = [];

  if (!timeStr) return times;

  const entries = timeStr.split(',');
  for (const entry of entries) {
    const match = entry.trim().match(/(\d{2})\.(\d{2})\s*-\s*(\d{2})\.(\d{2})\s+(\w+)/);
    if (!match) continue;

    const [, startHour, startMin, endHour, endMin, day] = match;
    const startMinutes = parseInt(startHour) * 60 + parseInt(startMin);
    const endMinutes = parseInt(endHour) * 60 + parseInt(endMin);
    const startSlot = findSlotContainingStart(startMinutes);
    const endSlot = findSlotContainingEnd(endMinutes);

    if (!startSlot || !endSlot || startSlot > endSlot) {
      continue;
    }

    times.push({
      day: parseDay(day),
      startSlot,
      endSlot,
    });
  }

  return times;
}

function parseRoomType(type: string): string {
  const typeMap: Record<string, string> = {
    theory: 'THEORY',
    'Lab Multimedia': 'LAB_MULTIMEDIA',
    lab: 'LAB_MULTIMEDIA',
    Lab: 'LAB_MULTIMEDIA',
  };

  return typeMap[type?.trim()] || 'THEORY';
}

function parseRoomLocation(location: string): 'A' | 'B' {
  return String(location ?? '').trim().toUpperCase() === 'A' ? 'A' : 'B';
}

function parseCourseType(type: string): string {
  return type?.toUpperCase() === 'WAJIB' ? 'WAJIB' : 'PILIHAN';
}

function parseClassType(type: string): string {
  return type?.toLowerCase() === 'sore' ? 'SORE' : 'PAGI';
}

function normalizeClassName(className: string): string {
  return className
    .trim()
    .replace(/\s*-\s*/g, '-')
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

function parseKelasToClasses(kelasStr: string): string[] {
  return splitMultiValue(kelasStr).map(normalizeClassName);
}

function buildAudienceSignature(classNames: string[]): string {
  return classNames
    .map((className) => className.toLowerCase().replace(/\s+/g, ''))
    .sort((left, right) => left.localeCompare(right))
    .join('::');
}

function extractProdiCodeFromClassName(className: string): string {
  const normalized = normalizeClassName(className);
  const match = normalized.match(/^([A-Z]+)/);

  if (!match) {
    throw new Error(`Cannot derive prodi code from class "${className}"`);
  }

  return match[1]!;
}

function buildAudienceMembers(
  course: any,
  prodiByCode: Map<string, { id: string; code: string; name: string }>,
): AudienceMember[] {
  const declaredProdiNames = parseProdiNames(course.Prodi);
  const declaredProdiCodes = new Set(declaredProdiNames.map(getProdiCode));
  const classNames = parseKelasToClasses(String(course.Kelas || ''));

  if (classNames.length === 0) {
    throw new Error(`No class names found for ${course.Kode_Matakuliah}`);
  }

  return classNames.map((className) => {
    const prodiCode = extractProdiCodeFromClassName(className);
    const prodi = prodiByCode.get(prodiCode);

    if (!prodi) {
      throw new Error(`Program Studi code ${prodiCode} not found for class ${className}`);
    }

    if (declaredProdiCodes.size > 0 && !declaredProdiCodes.has(prodiCode)) {
      throw new Error(
        `Class ${className} resolves to prodi ${prodiCode}, but Prodi cell is "${String(course.Prodi || '').trim()}"`,
      );
    }

    return { className, prodiCode };
  });
}

async function seedAdminUser() {
  console.log('👤 Creating admin user...');

  const existingUser = await prisma.user.findUnique({
    where: { email: ADMIN_EMAIL },
  });

  if (existingUser) {
    console.log(`   Admin user already exists: ${ADMIN_EMAIL}`);
    return;
  }

  console.log('   ⚠️  Skipping admin user creation in seed.');
  console.log("       Run 'bun scripts/create-admin.ts' after API server is running.");
}

async function ensureAcademicVersions() {
  console.log('⚙️  Ensuring academic versions...');

  const versions = new Map<string, { id: string; academicYear: string; semesterType: SemesterType }>();

  for (const dataset of DATASETS) {
    const isActive = dataset.semesterType === ACTIVE_SEMESTER_TYPE;
    const version = await prisma.academicVersion.upsert({
      where: {
        academicYear_semesterType: {
          academicYear: dataset.academicYear,
          semesterType: dataset.semesterType,
        },
      },
      update: {
        isActive,
      },
      create: {
        academicYear: dataset.academicYear,
        semesterType: dataset.semesterType,
        isActive,
      },
    });

    versions.set(`${dataset.academicYear}:${dataset.semesterType}`, version);
  }

  const activeVersion = Array.from(versions.values()).find(
    (version) => version.semesterType === ACTIVE_SEMESTER_TYPE,
  );

  if (!activeVersion) {
    throw new Error('Active academic version not found after upsert');
  }

  await prisma.academicVersion.updateMany({
    where: {
      NOT: { id: activeVersion.id },
      isActive: true,
    },
    data: { isActive: false },
  });

  await prisma.appSetting.upsert({
    where: { id: 'general' },
    update: {
      activeVersionId: activeVersion.id,
      defaultOptimizationPreset: 'FAST',
      askOptimizationPresetBeforeStart: true,
      optimizationAdvancedOverrides: null,
      integrationApiKeyHash: null,
      integrationApiKeyPrefix: null,
      integrationApiKeyLastFour: null,
      integrationApiKeyCreatedAt: null,
      integrationApiKeyLastUsedAt: null,
    },
    create: {
      id: 'general',
      activeVersionId: activeVersion.id,
      defaultOptimizationPreset: 'FAST',
      askOptimizationPresetBeforeStart: true,
      optimizationAdvancedOverrides: null,
      integrationApiKeyHash: null,
      integrationApiKeyPrefix: null,
      integrationApiKeyLastFour: null,
      integrationApiKeyCreatedAt: null,
      integrationApiKeyLastUsedAt: null,
    },
  });

  return versions;
}

async function seedRooms(rooms: any[], versionId: string) {
  console.log('🚪 Seeding rooms...');

  for (const room of rooms) {
    await prisma.room.upsert({
      where: {
        versionId_code: {
          versionId,
          code: room.Code,
        },
      },
      update: {
        name: room.Name,
        location: parseRoomLocation(room.Location),
        type: parseRoomType(room.Type),
        capacity: parseInt(room.Capacity) || 30,
      },
      create: {
        versionId,
        code: room.Code,
        name: room.Name,
        location: parseRoomLocation(room.Location),
        type: parseRoomType(room.Type),
        capacity: parseInt(room.Capacity) || 30,
        isActive: true,
      },
    });
  }

  console.log(`   ✓ Seeded ${rooms.length} rooms`);
}

async function seedProdiAndLecturers(lecturers: any[], courses: any[], versionId: string) {
  console.log('👨‍🏫 Seeding program studi and lecturers...');

  const prodiMap = new Map<string, { code: string; name: string }>();
  const lecturerMap = new Map<string, any>();

  for (const lecturer of lecturers) {
    const prodiName = normalizeProdiName(lecturer.Prodi?.trim());
    if (!prodiName || prodiName.length < 2) continue;
    const prodiCode = getProdiCode(prodiName);

    prodiMap.set(prodiCode, { code: prodiCode, name: prodiName });
    lecturerMap.set(lecturer.Code, {
      ...lecturer,
      prodiCode,
      prodiName,
    });
  }

  for (const course of courses) {
    for (const prodiName of parseProdiNames(course.Prodi)) {
      const prodiCode = getProdiCode(prodiName);
      prodiMap.set(prodiCode, { code: prodiCode, name: prodiName });
    }

    for (const className of parseKelasToClasses(String(course.Kelas || ''))) {
      const prodiCode = extractProdiCodeFromClassName(className);
      if (!prodiMap.has(prodiCode)) {
        prodiMap.set(prodiCode, { code: prodiCode, name: prodiCode });
      }
    }
  }

  const prodiRecords: Record<string, any> = {};
  for (const [code, data] of prodiMap) {
    const prodi = await prisma.programStudi.upsert({
      where: {
        versionId_code: {
          versionId,
          code,
        },
      },
      update: { name: data.name },
      create: {
        versionId,
        code,
        name: data.name,
      },
    });
    prodiRecords[code] = prodi;
  }

  console.log(`   ✓ Seeded ${prodiMap.size} program studi`);

  for (const [code, data] of lecturerMap) {
    const prodi = prodiRecords[data.prodiCode];
    if (!prodi) continue;

    const lecturer = await prisma.lecturer.upsert({
      where: {
        versionId_code: {
          versionId,
          code,
        },
      },
      update: {
        name: data.Name,
        prodiId: prodi.id,
      },
      create: {
        versionId,
        code,
        name: data.Name,
        prodiId: prodi.id,
      },
    });

    await prisma.lecturerUnavailability.deleteMany({
      where: { lecturerId: lecturer.id },
    });

    const unavailabilities = parseUnavailability(data.Unavailability);
    for (const time of unavailabilities) {
      await prisma.lecturerUnavailability.upsert({
        where: {
          lecturerId_day_startSlot_endSlot: {
            lecturerId: lecturer.id,
            day: time.day as any,
            startSlot: time.startSlot,
            endSlot: time.endSlot,
          },
        },
        update: {},
        create: {
          lecturerId: lecturer.id,
          day: time.day as any,
          startSlot: time.startSlot,
          endSlot: time.endSlot,
        },
      });
    }
  }

  console.log(`   ✓ Seeded ${lecturerMap.size} lecturers`);

  return { prodiRecords, lecturerMap };
}

async function createPlaceholderLecturers(
  courses: any[],
  prodiRecords: Record<string, any>,
  lecturerMap: Map<string, any>,
  versionId: string,
) {
  console.log('🔧 Checking for placeholder lecturers needed...');

  const courseLecturerCodes = new Set<string>();
  for (const course of courses) {
    parseCourseLecturerCodes(course.Lecturers).forEach((code) => courseLecturerCodes.add(code));
  }

  const missingLecturerCodes = Array.from(courseLecturerCodes).filter(
    (code) => !lecturerMap.has(code),
  );

  if (missingLecturerCodes.length === 0) {
    console.log('   ✓ No placeholder lecturers needed');
    return;
  }

  let defaultProdi = prodiRecords.GEN;
  if (!defaultProdi) {
    defaultProdi = await prisma.programStudi.upsert({
      where: {
        versionId_code: {
          versionId,
          code: 'GEN',
        },
      },
      update: { name: 'Generic Program' },
      create: {
        versionId,
        code: 'GEN',
        name: 'Generic Program',
      },
    });
    prodiRecords.GEN = defaultProdi;
  }

  console.log(`   Creating ${missingLecturerCodes.length} placeholder lecturer(s): ${missingLecturerCodes.join(', ')}`);

  for (const code of missingLecturerCodes) {
    await prisma.lecturer.upsert({
      where: {
        versionId_code: {
          versionId,
          code,
        },
      },
      update: {},
      create: {
        versionId,
        code,
        name: `Lecturer ${code}`,
        prodiId: defaultProdi.id,
      },
    });

    lecturerMap.set(code, {
      code,
      Name: `Lecturer ${code}`,
      prodiCode: defaultProdi.code,
    });
  }

  console.log(`   ✓ Created ${missingLecturerCodes.length} placeholder lecturer(s)`);
}

async function seedCourses(courses: any[], versionId: string) {
  console.log('📚 Seeding courses...');
  console.log('   🏗️  Filtering classes with no lecturers...\n');

  const [allProdi, allLecturers, allRooms] = await Promise.all([
    prisma.programStudi.findMany({ where: { versionId } }),
    prisma.lecturer.findMany({ where: { versionId } }),
    prisma.room.findMany({ where: { versionId } }),
  ]);

  const prodiByCode = new Map(allProdi.map((prodi) => [prodi.code, prodi]));
  const lecturerByCode = new Map(allLecturers.map((lecturer) => [lecturer.code, lecturer]));
  const roomByCode = new Map(allRooms.map((room) => [room.code, room]));

  let successCount = 0;
  let skipCount = 0;
  const skippedClasses: Array<{ code: string; name: string; reason: string }> = [];

  for (const course of courses) {
    const lecturerCodes = parseCourseLecturerCodes(course.Lecturers);
    const validLecturers = lecturerCodes
      .map((code) => lecturerByCode.get(code))
      .filter(Boolean);

    if (validLecturers.length === 0) {
      console.log(`   ⚠️  Skipping ${course.Kode_Matakuliah}: No lecturers on class ${course.Mata_Kuliah}`);
      skipCount++;
      skippedClasses.push({
        code: course.Kode_Matakuliah,
        name: course.Mata_Kuliah,
        reason: 'No lecturers',
      });
      continue;
    }

    try {
      const audienceMembers = buildAudienceMembers(course, prodiByCode);
      const kelasValue = audienceMembers.map((audience) => audience.className).join(', ');
      const audienceSignature = buildAudienceSignature(
        audienceMembers.map((audience) => audience.className),
      );

      const courseRecord = await prisma.course.upsert({
        where: {
          versionId_code_audienceSignature: {
            versionId,
            code: course.Kode_Matakuliah,
            audienceSignature,
          },
        },
        update: {
          name: course.Mata_Kuliah,
          kelas: kelasValue,
          sks: parseInt(course.SKS) || 3,
          jenis: parseCourseType(course.Jenis),
          peserta: parseInt(course.Peserta) || 30,
          classType: parseClassType(course.Class_Type),
          shouldOnTheLab: String(course.should_on_the_lab || '').toLowerCase() === 'yes',
        },
        create: {
          versionId,
          audienceSignature,
          kelas: kelasValue,
          code: course.Kode_Matakuliah,
          name: course.Mata_Kuliah,
          sks: parseInt(course.SKS) || 3,
          jenis: parseCourseType(course.Jenis),
          peserta: parseInt(course.Peserta) || 30,
          classType: parseClassType(course.Class_Type),
          shouldOnTheLab: String(course.should_on_the_lab || '').toLowerCase() === 'yes',
        },
      });

      await prisma.$transaction([
        prisma.courseClass.deleteMany({ where: { courseId: courseRecord.id } }),
        prisma.courseLecturer.deleteMany({ where: { courseId: courseRecord.id } }),
        prisma.courseRoom.deleteMany({ where: { courseId: courseRecord.id } }),
      ]);

      if (audienceMembers.length > 0) {
        await prisma.courseClass.createMany({
          data: audienceMembers.map((audience, index) => {
            const prodi = prodiByCode.get(audience.prodiCode);
            if (!prodi) {
              throw new Error(`Program Studi code ${audience.prodiCode} not found while creating course classes`);
            }

            return {
              courseId: courseRecord.id,
              prodiId: prodi.id,
              className: audience.className,
              sortOrder: index + 1,
            };
          }),
        });
      }

      if (lecturerCodes.length > 0) {
        await prisma.courseLecturer.createMany({
          data: lecturerCodes.flatMap((code, index) => {
            const lecturer = lecturerByCode.get(code);
            if (!lecturer) return [];
            return [{
              courseId: courseRecord.id,
              lecturerId: lecturer.id,
              position: index + 1,
            }];
          }),
        });
      }

      const roomCodes = splitMultiValue(course.rooms);
      if (roomCodes.length > 0) {
        await prisma.courseRoom.createMany({
          data: roomCodes.flatMap((roomCode) => {
            const room = roomByCode.get(roomCode);
            if (!room) return [];
            return [{
              courseId: courseRecord.id,
              roomId: room.id,
            }];
          }),
        });
      }

      successCount++;
    } catch (error) {
      console.log(`   ⚠️  Skipping ${course.Kode_Matakuliah}: ${error instanceof Error ? error.message : String(error)}`);
      skipCount++;
      skippedClasses.push({
        code: course.Kode_Matakuliah,
        name: course.Mata_Kuliah,
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  }

  console.log('');
  console.log('✅ Initial solution generated:');
  console.log(`   Successfully placed: ${successCount}/${courses.length}`);
  console.log(`   Failed to place: ${skipCount}/${courses.length}`);

  return { successCount, skipCount, skippedClasses };
}

async function seedDataset(dataset: DatasetConfig, versionId: string) {
  console.log('='.repeat(70));
  console.log(`  Seeding ${dataset.academicYear} ${dataset.semesterType}`);
  console.log('='.repeat(70));

  const { rooms, lecturers, courses } = loadDataFromExcel(dataset.filePath);

  await seedRooms(rooms, versionId);
  const { prodiRecords, lecturerMap } = await seedProdiAndLecturers(lecturers, courses, versionId);
  await createPlaceholderLecturers(courses, prodiRecords, lecturerMap, versionId);
  const result = await seedCourses(courses, versionId);

  console.log(`   Summary ${dataset.semesterType}: rooms=${rooms.length}, lecturers=${lecturers.length}, courses=${result.successCount}/${courses.length}`);
  console.log('');

  return {
    rooms: rooms.length,
    lecturers: lecturers.length,
    totalCourses: courses.length,
    successCount: result.successCount,
    skipCount: result.skipCount,
  };
}

async function main() {
  console.log('🌱 Starting database seed...\n');
  console.log('='.repeat(70));
  console.log('  SIJAKU DATABASE SEEDER');
  console.log('='.repeat(70) + '\n');

  prisma = await getPrisma();

  try {
    const versions = await ensureAcademicVersions();
    const summaries = [] as Array<{
      semesterType: SemesterType;
      rooms: number;
      lecturers: number;
      totalCourses: number;
      successCount: number;
      skipCount: number;
    }>;

    for (const dataset of DATASETS) {
      const version = versions.get(`${dataset.academicYear}:${dataset.semesterType}`);
      if (!version) {
        throw new Error(`Missing version for ${dataset.academicYear} ${dataset.semesterType}`);
      }

      const summary = await seedDataset(dataset, version.id);
      summaries.push({ semesterType: dataset.semesterType, ...summary });
    }

    await seedAdminUser();

    console.log('='.repeat(70));
    console.log('✨ Database seeded successfully!');
    console.log('='.repeat(70) + '\n');

    console.log('📊 SUMMARY:');
    summaries.forEach((summary) => {
      console.log(
        `   ${summary.semesterType}: rooms=${summary.rooms}, lecturers=${summary.lecturers}, courses=${summary.successCount}/${summary.totalCourses} (filtered: ${summary.skipCount})`,
      );
    });
    console.log(`   Active version: 2025/2026 ${ACTIVE_SEMESTER_TYPE}`);
    console.log('');
    console.log('⚠️  NEXT STEPS:');
    console.log('   Create admin user: bun scripts/create-admin.ts');
    console.log(`   Email: ${ADMIN_EMAIL} | Password: ${ADMIN_PASSWORD}`);
    console.log('');
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main();
