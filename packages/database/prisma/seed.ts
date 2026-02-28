import { config } from 'dotenv';
config();

import { parse } from 'csv-parse/sync';
import { getPrisma } from '../src/client';
import { readFileSync } from 'fs';
import { join } from 'path';

let prisma: Awaited<ReturnType<typeof getPrisma>>;

// Helper function to read and parse CSV
function readCSV(filename: string) {
  const content = readFileSync(join(process.cwd(), '../../', filename), 'utf-8');
  return parse(content, {
    columns: true,
    skip_empty_lines: true,
    delimiter: ';',
  });
}

// Parse day names to enum
function parseDay(day: string): string {
  const dayMap: Record<string, string> = {
    'Monday': 'SENIN',
    'Tuesday': 'SELASA',
    'Wednesday': 'RABU',
    'Thursday': 'KAMIS',
    'Friday': 'JUMAT',
    'Saturday': 'SABTU',
    'Sunday': 'MINGGU',
    'Senin': 'SENIN',
    'Selasa': 'SELASA',
    'Rabu': 'RABU',
    'Kamis': 'KAMIS',
    'Jumat': 'JUMAT',
    'Sabtu': 'SABTU',
    'Minggu': 'MINGGU',
  };
  return dayMap[day] || day.toUpperCase();
}

// Parse preferred time
function parsePreferredTime(timeStr: string) {
  const times: Array<{ day: string; startSlot: number; endSlot: number }> = [];
  
  if (!timeStr) return times;
  
  const entries = timeStr.split(',');
  for (const entry of entries) {
    const match = entry.trim().match(/(\d{2})\.(\d{2})\s*-\s*(\d{2})\.(\d{2})\s+(\w+)/);
    if (match) {
      const [, startHour, startMin, endHour, endMin, day] = match;
      // Convert time to slot (assuming 50-min slots starting from 07:30)
      const startMinutes = parseInt(startHour) * 60 + parseInt(startMin);
      const endMinutes = parseInt(endHour) * 60 + parseInt(endMin);
      const firstSlotMinutes = 7 * 60 + 30; // 07:30
      const slotDuration = 50;
      
      const startSlot = Math.floor((startMinutes - firstSlotMinutes) / slotDuration) + 1;
      const endSlot = Math.floor((endMinutes - firstSlotMinutes) / slotDuration) + 1;
      
      times.push({
        day: parseDay(day),
        startSlot: Math.max(1, startSlot),
        endSlot: Math.min(11, endSlot),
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

// Parse course type
function parseCourseType(type: string): string {
  return type?.toUpperCase() === 'WAJIB' ? 'WAJIB' : 'PILIHAN';
}

// Parse class type
function parseClassType(type: string): string {
  return type?.toLowerCase() === 'sore' ? 'SORE' : 'PAGI';
}

async function seedRooms() {
  console.log('🚪 Seeding rooms...');
  const rooms = readCSV('ruangan.csv');
  
  for (const room of rooms) {
    await prisma.room.upsert({
      where: { code: room.Code },
      update: {
        name: room.Name,
        type: parseRoomType(room.Type),
        capacity: parseInt(room.Capacity) || 30,
      },
      create: {
        code: room.Code,
        name: room.Name,
        type: parseRoomType(room.Type),
        capacity: parseInt(room.Capacity) || 30,
        isActive: true,
      },
    });
  }
  
  console.log(`✅ Seeded ${rooms.length} rooms`);
}

async function seedProdiAndLecturers() {
  console.log('👨‍🏫 Seeding program studi and lecturers...');
  const lecturers = readCSV('dosen.csv');
  
  // Group lecturers by prodi
  const prodiMap = new Map<string, { code: string; name: string }>();
  const lecturerMap = new Map<string, any>();
  
  for (const lecturer of lecturers) {
    const prodiName = lecturer.Prodi?.trim();
    const prodiCode = prodiName?.substring(0, 3).toUpperCase();
    
    if (prodiName && !prodiMap.has(prodiCode)) {
      prodiMap.set(prodiCode, {
        code: prodiCode,
        name: prodiName,
      });
    }
    
    lecturerMap.set(lecturer.Code, {
      ...lecturer,
      prodiCode,
    });
  }
  
  // Create prodi
  const prodiRecords: Record<string, any> = {};
  for (const [code, data] of prodiMap) {
    const prodi = await prisma.programStudi.upsert({
      where: { code },
      update: { name: data.name },
      create: {
        code,
        name: data.name,
      },
    });
    prodiRecords[code] = prodi;
  }
  
  console.log(`✅ Seeded ${prodiMap.size} program studi`);
  
  // Create lecturers
  for (const [code, data] of lecturerMap) {
    const prodi = prodiRecords[data.prodiCode];
    if (!prodi) continue;
    
    const lecturer = await prisma.lecturer.upsert({
      where: { code },
      update: {
        name: data.Name,
        transitTime: parseInt(data.Transit_Time) || 0,
        maxDailyPeriods: parseInt(data.Max_Daily_Periods) || 8,
        preferredRoom: data.Prefered_Room || null,
      },
      create: {
        code,
        name: data.Name,
        prodiId: prodi.id,
        transitTime: parseInt(data.Transit_Time) || 0,
        maxDailyPeriods: parseInt(data.Max_Daily_Periods) || 8,
        preferredRoom: data.Prefered_Room || null,
      },
    });
    
    // Add research days
    if (data.Research_Day) {
      const day = parseDay(data.Research_Day);
      await prisma.lecturerResearchDay.upsert({
        where: {
          lecturerId_day: {
            lecturerId: lecturer.id,
            day: day as any,
          },
        },
        update: {},
        create: {
          lecturerId: lecturer.id,
          day: day as any,
        },
      });
    }
    
    // Add preferred times
    const preferredTimes = parsePreferredTime(data.Prefered_Time);
    for (const time of preferredTimes) {
      await prisma.lecturerPreferredTime.create({
        data: {
          lecturerId: lecturer.id,
          day: time.day as any,
          startSlot: time.startSlot,
          endSlot: time.endSlot,
          preferenceLevel: 'HIGH',
        },
      });
    }
  }
  
  console.log(`✅ Seeded ${lecturerMap.size} lecturers`);
}

async function seedCourses() {
  console.log('📚 Seeding courses...');
  const courses = readCSV('kebutuhan_kelas.csv');
  
  // Get all prodi records
  const allProdi = await prisma.programStudi.findMany();
  const prodiByName = new Map(allProdi.map(p => [p.name.toLowerCase(), p]));
  
  // Get all lecturer records
  const allLecturers = await prisma.lecturer.findMany();
  const lecturerByCode = new Map(allLecturers.map(l => [l.code, l]));
  
  // Get all rooms
  const allRooms = await prisma.room.findMany();
  const roomByCode = new Map(allRooms.map(r => [r.code, r]));
  
  let courseCount = 0;
  
  for (const course of courses) {
    const prodiName = course.Prodi?.trim();
    const prodi = prodiByName.get(prodiName?.toLowerCase());
    
    if (!prodi) {
      console.warn(`⚠️  Prodi not found: ${prodiName}`);
      continue;
    }
    
    // Create course
    const courseRecord = await prisma.course.upsert({
      where: {
        code_kelas_prodiId: {
          code: course.Kode_Matakuliah,
          kelas: course.Kelas,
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
        prodiId: prodi.id,
        kelas: course.Kelas,
        code: course.Kode_Matakuliah,
        name: course.Mata_Kuliah,
        sks: parseInt(course.SKS) || 3,
        jenis: parseCourseType(course.Jenis),
        peserta: parseInt(course.Peserta) || 30,
        classType: parseClassType(course.Class_Type),
        shouldOnTheLab: course.should_on_the_lab?.toLowerCase() === 'yes',
      },
    });
    
    // Add lecturers to course
    const lecturerCodes = [
      course.Kode_Dosen1,
      course.Kode_Dosen2,
      course.Kode_Dosen_Prodi_Lain1,
      course.Kode_Dosen_Prodi_Lain2,
    ].filter(Boolean);
    
    for (const code of lecturerCodes) {
      const lecturer = lecturerByCode.get(code);
      if (lecturer) {
        await prisma.courseLecturer.upsert({
          where: {
            courseId_lecturerId_lecturerType: {
              courseId: courseRecord.id,
              lecturerId: lecturer.id,
              lecturerType: 'PRIMARY_1',
            },
          },
          update: {},
          create: {
            courseId: courseRecord.id,
            lecturerId: lecturer.id,
            lecturerType: 'PRIMARY_1',
          },
        });
      }
    }
    
    // Add preferred rooms
    if (course.rooms) {
      const roomCodes = course.rooms.split(',').map((r: string) => r.trim());
      let priority = 1;
      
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
            update: { priority },
            create: {
              courseId: courseRecord.id,
              roomId: room.id,
              priority: Math.min(priority, 5),
            },
          });
          priority++;
        }
      }
    }
    
    courseCount++;
  }
  
  console.log(`✅ Seeded ${courseCount} courses`);
}

async function main() {
  console.log('🌱 Starting database seed...\n');
  
  // Initialize Prisma client
  prisma = await getPrisma();
  
  try {
    await seedRooms();
    await seedProdiAndLecturers();
    await seedCourses();
    
    console.log('\n✨ Database seeded successfully!');
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main();
