/**
 * Database Seeder for SIJAKU
 * Seeds data from Excel file (apps/worker/src/data_uisi.xlsx)
 * with filtering like the optimization worker
 */

import { config } from 'dotenv';
config();

import * as XLSX from 'xlsx';
import { getPrisma } from '../src/client';
import { join } from 'path';

let prisma: Awaited<ReturnType<typeof getPrisma>>;

// Excel file path
const EXCEL_PATH = join(process.cwd(), '../../apps/worker/src/data_uisi.xlsx');

// Admin user config
const ADMIN_EMAIL = 'admin@uisi.ac.id';
const ADMIN_PASSWORD = 'admin123';
const DEFAULT_ACADEMIC_YEAR = '2025/2026';
const DEFAULT_SEMESTER_TYPE = 'GENAP' as const;

/**
 * Load data from Excel file
 */
function loadDataFromExcel() {
  console.log(`📂 Loading data from Excel: ${EXCEL_PATH}`);
  
  const workbook = XLSX.readFile(EXCEL_PATH);
  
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
  console.log(`   Classes: ${courses.length}`);
  console.log('');
  
  return { rooms, lecturers, courses };
}

// Parse day names to enum (keep English as-is, convert Indonesian to English)
function parseDay(day: string): string {
  const dayMap: Record<string, string> = {
    'Monday': 'MONDAY',
    'Tuesday': 'TUESDAY',
    'Wednesday': 'WEDNESDAY',
    'Thursday': 'THURSDAY',
    'Friday': 'FRIDAY',
    'Saturday': 'SATURDAY',
    'Sunday': 'SUNDAY',
    'Senin': 'MONDAY',
    'Selasa': 'TUESDAY',
    'Rabu': 'WEDNESDAY',
    'Kamis': 'THURSDAY',
    'Jumat': 'FRIDAY',
    'Sabtu': 'SATURDAY',
    'Minggu': 'SUNDAY',
  };
  return dayMap[day] || day.toUpperCase();
}

/**
 * Normalize prodi names to match between lecturers and courses
 * Maps various naming conventions to canonical names
 */
function normalizeProdiName(name: string): string {
  if (!name) return '';

  const normalized = name.toLowerCase().trim();

  // Prodi name mappings - exact matches
  const mappings: Record<string, string> = {
    // Management variations (use Indonesian names)
    'management': 'Manajemen',
    'manajemen': 'Manajemen',
    'magister management': 'Magister Manajemen',
    'magister manajemen': 'Magister Manajemen',

    // Accounting variations
    'akuntansi': 'Akuntansi',
    'akuntanasi': 'Akuntansi',

    // Engineering Management variations
    'manajemen rekayasa': 'Manajemen Rekayasa',

    // Logistics
    'teknik logistik': 'Teknik Logistik',

    // Chemical Engineering
    'teknik kimia': 'Teknik Kimia',

    // Other programs
    'desain komunikasi visual': 'Desain Komunikasi Visual',
    'dkv': 'Desain Komunikasi Visual',
    'teknik industri': 'Teknik Industri',
    'informatika': 'Informatika',
    'sistem informasi': 'Sistem Informasi',
    'teknik elektro': 'Teknik Elektro',
    'teknik mesin': 'Teknik Mesin',
    'teknik sipil': 'Teknik Sipil',
    
    // [B-02] Additional prodi variations found in courses
    'manajemen rekayasa industri': 'Manajemen Rekayasa',
    'manajemen rekayasa (mr)': 'Manajemen Rekayasa',
    'mr': 'Manajemen Rekayasa',
    
    // LB (Luar Biasa) - External/Guest Lecturers
    'lb': 'Luar Biasa',
  };

  // Check for exact match first
  if (mappings[normalized]) {
    return mappings[normalized];
  }

  // Check for partial matches
  for (const [key, value] of Object.entries(mappings)) {
    if (normalized.includes(key)) {
      return value;
    }
  }

  // Return title case as fallback
  return name.replace(/\w\S*/g, (txt) =>
    txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
  );
}

/**
 * Get prodi code from normalized prodi name
 * Uses specific 2-letter codes as defined by UISI
 */
function getProdiCode(normalizedName: string): string {
  const codeMap: Record<string, string> = {
    'Magister Manajemen': 'MM',
    'Akuntansi': 'AK',
    'Ekonomi Syariah': 'ES',
    'Manajemen': 'MG',
    'Manajemen Rekayasa': 'MR',
    'Teknik Kimia': 'TK',
    'Teknik Logistik': 'TL',
    'Teknologi Industri Pertanian': 'TIP',
    'Desain Komunikasi Visual': 'DKV',
    'Informatika': 'IF',
    'Sistem Informasi': 'SI',
    'Luar Biasa': 'LB',
  };
  
  return codeMap[normalizedName] || normalizedName.substring(0, 2).toUpperCase();
}

// Parse time ranges from lecturer unavailability text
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
    if (match) {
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
  }
  
  return times;
}

// Parse room type
function parseRoomType(type: string): string {
  const typeMap: Record<string, string> = {
    'theory': 'THEORY',
    'Lab Multimedia': 'LAB_MULTIMEDIA',
    'lab': 'LAB_MULTIMEDIA',
    'Lab': 'LAB_MULTIMEDIA',
  };
  return typeMap[type?.trim()] || 'THEORY';
}

function parseRoomLocation(location: string): 'A' | 'B' {
  return String(location ?? '').trim().toUpperCase() === 'A' ? 'A' : 'B';
}

// Parse course type
function parseCourseType(type: string): string {
  return type?.toUpperCase() === 'WAJIB' ? 'WAJIB' : 'PILIHAN';
}

// Parse class type
function parseClassType(type: string): string {
  return type?.toLowerCase() === 'sore' ? 'SORE' : 'PAGI';
}

/**
 * Parse kelas string to extract individual class names
 * e.g., "IF-7A,IF-7B" -> ["IF-7A", "IF-7B"]
 * e.g., "IF-3A, IF-3B,IF-5A, IF-5B" -> ["IF-3A", "IF-3B", "IF-5A", "IF-5B"]
 */
function parseKelasToClasses(kelasStr: string): string[] {
  if (!kelasStr) return [];
  
  // Split by comma and clean up each class name
  return kelasStr
    .split(',')
    .map(c => c.trim())
    .filter(c => c.length > 0);
}



/**
 * Seed admin user with Better Auth
 */
async function seedAdminUser() {
  console.log('👤 Creating admin user...');
  
  // Check if admin already exists
  const existingUser = await prisma.user.findUnique({
    where: { email: ADMIN_EMAIL },
  });
  
  if (existingUser) {
    console.log(`   Admin user already exists: ${ADMIN_EMAIL}`);
    return;
  }
  
  // Note: Admin user should be created via Better Auth API after server starts
  // Run: bun scripts/create-admin.ts
  console.log(`   ⚠️  Skipping admin user creation in seed.`);
  console.log(`       Run 'bun scripts/create-admin.ts' after API server is running.`);
}

async function seedAppSettings() {
  console.log('⚙️  Seeding application settings...');

  const activeVersion = await prisma.academicVersion.upsert({
    where: {
      academicYear_semesterType: {
        academicYear: DEFAULT_ACADEMIC_YEAR,
        semesterType: DEFAULT_SEMESTER_TYPE,
      },
    },
    update: {
      isActive: true,
    },
    create: {
      academicYear: DEFAULT_ACADEMIC_YEAR,
      semesterType: DEFAULT_SEMESTER_TYPE,
      isActive: true,
    },
  });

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

  return activeVersion;
}

/**
 * Seed rooms
 */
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

/**
 * Seed Program Studi and Lecturers
 */
async function seedProdiAndLecturers(lecturers: any[], courses: any[], versionId: string) {
  console.log('👨‍🏫 Seeding program studi and lecturers...');

  // Group lecturers by prodi
  const prodiMap = new Map<string, { code: string; name: string; originalName: string }>();
  const lecturerMap = new Map<string, any>();

  for (const lecturer of lecturers) {
    const prodiNameRaw = lecturer.Prodi?.trim();
    const prodiName = normalizeProdiName(prodiNameRaw);
    // Skip invalid/unknown prodi (empty or too short)
    if (!prodiName || prodiName.length < 2) continue;
    const prodiCode = getProdiCode(prodiName);

    if (!prodiMap.has(prodiCode)) {
      prodiMap.set(prodiCode, {
        code: prodiCode,
        name: prodiName,
        originalName: prodiNameRaw,
      });
    }

    lecturerMap.set(lecturer.Code, {
      ...lecturer,
      prodiCode: getProdiCode(prodiName),
      prodiName,
    });
  }

  // Also scan courses to find prodi that exist only in courses
  for (const course of courses) {
    const prodiNameRaw = course.Prodi?.trim();
    const prodiName = normalizeProdiName(prodiNameRaw);
    // Skip invalid/unknown prodi (empty or too short)
    if (!prodiName || prodiName.length < 2) continue;
    const prodiCode = getProdiCode(prodiName);

    if (!prodiMap.has(prodiCode)) {
      prodiMap.set(prodiCode, {
        code: prodiCode,
        name: prodiName,
        originalName: prodiNameRaw,
      });
    }
  }

  // Create prodi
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
  
  // Create lecturers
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

/**
 * Create placeholder lecturers for course references that don't exist in lecturer sheet
 * [B-02] This ensures all courses can be seeded even if their lecturers are missing from the dosen sheet
 */
async function createPlaceholderLecturers(
  courses: any[],
  prodiRecords: Record<string, any>,
  lecturerMap: Map<string, any>,
  versionId: string,
) {
  console.log('🔧 Checking for placeholder lecturers needed...');
  
  // Collect all unique lecturer codes from courses
  const courseLecturerCodes = new Set<string>();
  for (const course of courses) {
    const codes = [
      course.Kode_Dosen1,
      course.Kode_Dosen2,
      course.Kode_Dosen_Prodi_Lain1,
      course.Kode_Dosen_Prodi_Lain2,
    ].filter(Boolean);
    codes.forEach(code => courseLecturerCodes.add(code));
  }
  
  // Find lecturer codes that exist in courses but not in lecturer sheet
  const missingLecturerCodes: string[] = [];
  for (const code of courseLecturerCodes) {
    if (!lecturerMap.has(code)) {
      missingLecturerCodes.push(code);
    }
  }
  
  if (missingLecturerCodes.length === 0) {
    console.log('   ✓ No placeholder lecturers needed');
    return;
  }
  
  console.log(`   Creating ${missingLecturerCodes.length} placeholder lecturer(s): ${missingLecturerCodes.join(', ')}`);
  
  // Get or create a default prodi for placeholder lecturers
  let defaultProdi = Object.values(prodiRecords)[0];
  if (!defaultProdi) {
    // Create a generic prodi if none exists
    defaultProdi = await prisma.programStudi.upsert({
      where: {
        versionId_code: {
          versionId,
          code: 'GEN',
        },
      },
      update: {},
      create: {
        versionId,
        code: 'GEN',
        name: 'Generic Program',
      },
    });
    prodiRecords['GEN'] = defaultProdi;
  }
  
  // Create placeholder lecturers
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
    lecturerMap.set(code, { code, Name: `Lecturer ${code}`, prodiCode: defaultProdi.code });
  }
  
  console.log(`   ✓ Created ${missingLecturerCodes.length} placeholder lecturer(s)`);
}

/**
 * Seed courses with filtering like the optimization worker
 */
async function seedCourses(courses: any[], versionId: string) {
  console.log('📚 Seeding courses...');
  console.log('   🏗️  Filtering classes with no lecturers...\n');
  
  // Get all prodi records
  const allProdi = await prisma.programStudi.findMany({
    where: { versionId },
  });
  const prodiByName = new Map(allProdi.map(p => [p.name.toLowerCase(), p]));
  
  // Get all lecturer records
  const allLecturers = await prisma.lecturer.findMany({
    where: { versionId },
  });
  const lecturerByCode = new Map(allLecturers.map(l => [l.code, l]));
  
  // Get all rooms
  const allRooms = await prisma.room.findMany({
    where: { versionId },
  });
  const roomByCode = new Map(allRooms.map(r => [r.code, r]));
  
  let successCount = 0;
  let skipCount = 0;
  const skippedClasses: Array<{ code: string; name: string; reason: string }> = [];
  
  for (const course of courses) {
    // Check if course has any lecturers FIRST (same as worker logic)
    const lecturerCodes = [
      course.Kode_Dosen1,
      course.Kode_Dosen2,
      course.Kode_Dosen_Prodi_Lain1,
      course.Kode_Dosen_Prodi_Lain2,
    ].filter(Boolean);
    
    const validLecturers = lecturerCodes
      .map(code => lecturerByCode.get(code))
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
    
    // Get prodi from course data (or from first lecturer if not found)
    const prodiNameRaw = course.Prodi?.trim();
    const prodiName = normalizeProdiName(prodiNameRaw);
    let prodi = prodiByName.get(prodiName.toLowerCase());
    
    // If prodi not found from course, use prodi from first valid lecturer
    if (!prodi && validLecturers.length > 0) {
      const firstLecturer = validLecturers[0];
      const lecturerProdi = await prisma.programStudi.findUnique({
        where: { id: firstLecturer.prodiId }
      });
      if (lecturerProdi) {
        prodi = lecturerProdi;
      }
    }
    
    if (!prodi) {
      console.log(`   ⚠️  Skipping ${course.Kode_Matakuliah}: Prodi not found (${prodiNameRaw})`);
      skipCount++;
      skippedClasses.push({
        code: course.Kode_Matakuliah,
        name: course.Mata_Kuliah,
        reason: 'Prodi not found',
      });
      continue;
    }
    
    // Use full kelas string without truncation (supports long class lists like "IF-3A, IF-3B,IF-5A, IF-5B")
    const kelasValue = String(course.Kelas || '').trim();
    
    // Create course
    const courseRecord = await prisma.course.upsert({
      where: {
        versionId_code_kelas_prodiId: {
          versionId,
          code: course.Kode_Matakuliah,
          kelas: kelasValue,
          prodiId: prodi.id,
        },
      },
      update: {
        name: course.Mata_Kuliah,
        sks: parseInt(course.SKS) || 3,
        jenis: parseCourseType(course.Jenis),
        peserta: parseInt(course.Peserta) || 30,
        classType: parseClassType(course.Class_Type),
        shouldOnTheLab: course.should_on_the_lab?.toLowerCase() === 'yes',
      },
      create: {
        versionId,
        prodiId: prodi.id,
        kelas: kelasValue,
        code: course.Kode_Matakuliah,
        name: course.Mata_Kuliah,
        sks: parseInt(course.SKS) || 3,
        jenis: parseCourseType(course.Jenis),
        peserta: parseInt(course.Peserta) || 30,
        classType: parseClassType(course.Class_Type),
        shouldOnTheLab: course.should_on_the_lab?.toLowerCase() === 'yes',
      },
    });
    
    // [B-02] Create CourseClass entries for each individual class
    const individualClasses = parseKelasToClasses(kelasValue);
    for (const className of individualClasses) {
      await prisma.courseClass.upsert({
        where: {
          courseId_className: {
            courseId: courseRecord.id,
            className: className,
          },
        },
        update: {},
        create: {
          courseId: courseRecord.id,
          className: className,
        },
      });
    }
    
    // Add lecturers to course
    let lecturerIndex = 0;
    const lecturerTypes = ['PRIMARY_1', 'PRIMARY_2', 'EXTERNAL_1', 'EXTERNAL_2'] as const;
    
    for (const code of lecturerCodes) {
      const lecturer = lecturerByCode.get(code);
      if (lecturer && lecturerIndex < 4) {
        await prisma.courseLecturer.upsert({
          where: {
            courseId_lecturerId_lecturerType: {
              courseId: courseRecord.id,
              lecturerId: lecturer.id,
              lecturerType: lecturerTypes[lecturerIndex],
            },
          },
          update: {},
          create: {
            courseId: courseRecord.id,
            lecturerId: lecturer.id,
            lecturerType: lecturerTypes[lecturerIndex],
          },
        });
        lecturerIndex++;
      }
    }
    
    // Add preferred rooms
    if (course.rooms) {
      const roomCodes = course.rooms.split(',').map((r: string) => r.trim());
      
      for (const roomCode of roomCodes) {
        const room = roomByCode.get(roomCode);
        if (room) {
          await prisma.courseRoom.upsert({
            where: {
              courseId_roomId: {
                courseId: courseRecord.id,
                roomId: room.id,
              },
            },
            update: {},
            create: {
              courseId: courseRecord.id,
              roomId: room.id,
            },
          });
        }
      }
    }
    
    successCount++;
  }
  
  console.log('');
  console.log('✅ Initial solution generated:');
  console.log(`   Successfully placed: ${successCount}/${courses.length}`);
  console.log(`   Failed to place: ${skipCount}/${courses.length}`);
  
  return { successCount, skipCount, skippedClasses };
}

/**
 * Main seed function
 */
async function main() {
  console.log('🌱 Starting database seed...\n');
  console.log('='.repeat(70));
  console.log('  SIJAKU DATABASE SEEDER');
  console.log('='.repeat(70) + '\n');
  
  // Initialize Prisma client
  prisma = await getPrisma();
  
  try {
    // Load data from Excel
    const { rooms, lecturers, courses } = loadDataFromExcel();
    
    console.log('🏗️  Seeding database...\n');
    
    // Seed in order: Rooms → Prodi & Lecturers → Placeholder Lecturers → Courses
    const activeVersion = await seedAppSettings();
    await seedRooms(rooms, activeVersion.id);
    const { prodiRecords, lecturerMap } = await seedProdiAndLecturers(lecturers, courses, activeVersion.id);
    
    // [B-02] Create placeholder lecturers for course references not in lecturer sheet
    await createPlaceholderLecturers(courses, prodiRecords, lecturerMap, activeVersion.id);
    
    const { successCount, skipCount } = await seedCourses(courses, activeVersion.id);
    
    // Create admin user
    console.log('');
    await seedAdminUser();
    
    console.log('');
    console.log('='.repeat(70));
    console.log('✨ Database seeded successfully!');
    console.log('='.repeat(70) + '\n');
    
    console.log('📊 SUMMARY:');
    console.log(`   Rooms: ${rooms.length}`);
    console.log(`   Lecturers: ${lecturers.length}`);
    console.log(`   Courses: ${successCount}/${courses.length} (Filtered: ${skipCount})`);
    console.log('');
    console.log('⚠️  NEXT STEPS:');
    console.log(`   Create admin user: bun scripts/create-admin.ts`);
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
