import { Injectable } from '@nestjs/common';
import { CourseJenis, ClassType, RoomType } from '@prisma/client';
import { prisma } from '@sijaku/database';
import { ImportStats, ExportQueryDto } from './dto/import.dto';
import {
  parseExcelFile,
  parseDay,
  parsePreferredTime,
  parseRoomType,
  parseCourseType,
  parseClassType,
  normalizeProdiName,
  parseKelasToClasses,
  generateExcelBuffer,
  getFieldValue,
} from './helpers/excel.helper';

@Injectable()
export class ImportService {
  // ==================== COURSES IMPORT ====================
  async importCourses(
    buffer: Buffer,
    overwrite: boolean = false,
  ): Promise<ImportStats> {
    const rows = parseExcelFile(buffer);
    const stats: ImportStats = {
      totalRows: rows.length,
      imported: 0,
      updated: 0,
      failed: 0,
      skipped: 0,
      errors: [],
    };

    // Cache lookups for performance
    const prodiCache = new Map<string, any>();
    const lecturerCache = new Map<string, any>();
    const roomCache = new Map<string, any>();

    // Pre-load all prodi, lecturers, and rooms
    const allProdi = await prisma.programStudi.findMany();
    const allLecturers = await prisma.lecturer.findMany();
    const allRooms = await prisma.room.findMany();

    for (const prodi of allProdi) {
      prodiCache.set(prodi.name.toLowerCase(), prodi);
      prodiCache.set(prodi.code.toLowerCase(), prodi);
    }

    for (const lecturer of allLecturers) {
      lecturerCache.set(lecturer.code.toLowerCase(), lecturer);
    }

    for (const room of allRooms) {
      roomCache.set(room.code.toLowerCase(), room);
    }

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 2; // Excel row numbers start at 1, header is row 1

      try {
        // Validate required fields
        const prodiValue = getFieldValue(row, 'prodi', 'Prodi');
        const kelasValue = getFieldValue(row, 'kelas', 'Kelas');
        const kodeMatakuliahValue = getFieldValue(
          row,
          'kodeMatakuliah',
          'Kode_Matakuliah',
          'kode_matakuliah',
        );
        const mataKuliahValue = getFieldValue(
          row,
          'mataKuliah',
          'Mata_Kuliah',
          'mata_kuliah',
        );
        const sksValue = getFieldValue(row, 'sks', 'SKS');

        if (!prodiValue) {
          throw new Error('prodi is required');
        }
        if (!kelasValue) {
          throw new Error('kelas is required');
        }
        if (!kodeMatakuliahValue) {
          throw new Error('kodeMatakuliah is required');
        }
        if (!mataKuliahValue) {
          throw new Error('mataKuliah is required');
        }
        if (!sksValue && sksValue !== 0) {
          throw new Error('sks is required');
        }

        const prodiName = normalizeProdiName(prodiValue);
        const kelasStr = String(kelasValue || '').trim();
        const code = String(kodeMatakuliahValue || '').trim();
        const name = String(mataKuliahValue || '').trim();
        const sks = parseInt(sksValue) || 3;
        const jenis: CourseJenis = parseCourseType(
          getFieldValue(row, 'jenis', 'Jenis'),
        ) as CourseJenis;
        const peserta =
          parseInt(getFieldValue(row, 'peserta', 'Peserta')) || 30;
        const classType: ClassType = parseClassType(
          getFieldValue(row, 'classType', 'Class_Type', 'class_type'),
        ) as ClassType;
        const shouldOnTheLab =
          String(
            getFieldValue(row, 'shouldOnTheLab', 'should_on_the_lab') || '',
          ).toLowerCase() === 'yes';

        // Find prodi
        let prodi = prodiCache.get(prodiName.toLowerCase());
        if (!prodi) {
          // Try to find by partial match
          for (const [key, value] of prodiCache.entries()) {
            if (
              key.includes(prodiName.toLowerCase()) ||
              prodiName.toLowerCase().includes(key)
            ) {
              prodi = value;
              break;
            }
          }
        }

        if (!prodi) {
          throw new Error(`Program Studi not found: ${prodiName}`);
        }

        // Check if course exists
        const existingCourse = await prisma.course.findUnique({
          where: {
            code_kelas_prodiId: {
              code,
              kelas: kelasValue,
              prodiId: prodi.id,
            },
          },
          include: {
            lecturers: true,
            rooms: true,
          },
        });

        if (existingCourse && !overwrite) {
          stats.skipped++;
          stats.errors.push({
            row: rowNum,
            message: `Course already exists: ${code} - ${kelasValue} (use overwrite=true to update)`,
          });
          continue;
        }

        // Prepare lecturer codes
        const lecturerCodes = [
          getFieldValue(row, 'kodeDosen1', 'Kode_Dosen1', 'kode_dosen1'),
          getFieldValue(row, 'kodeDosen2', 'Kode_Dosen2', 'kode_dosen2'),
          getFieldValue(
            row,
            'kodeDosenProdiLain1',
            'Kode_Dosen_Prodi_Lain1',
            'kode_dosen_prodi_lain1',
          ),
          getFieldValue(
            row,
            'kodeDosenProdiLain2',
            'Kode_Dosen_Prodi_Lain2',
            'kode_dosen_prodi_lain2',
          ),
        ].filter(Boolean);

        // Validate lecturers exist
        const validLecturers: any[] = [];
        for (const code of lecturerCodes) {
          const lecturer = lecturerCache.get(code.toString().toLowerCase());
          if (!lecturer) {
            throw new Error(`Lecturer not found: ${code}`);
          }
          validLecturers.push(lecturer);
        }

        // Upsert course
        let course;
        if (existingCourse) {
          course = await prisma.course.update({
            where: { id: existingCourse.id },
            data: {
              name,
              sks,
              jenis,
              peserta,
              classType,
              shouldOnTheLab,
            },
          });
          stats.updated++;
        } else {
          course = await prisma.course.create({
            data: {
              prodiId: prodi.id,
              kelas: kelasValue,
              code,
              name,
              sks,
              jenis,
              peserta,
              classType,
              shouldOnTheLab,
            },
          });
          stats.imported++;
        }

        // Create CourseClass entries - BATCH INSERT
        const individualClasses = parseKelasToClasses(kelasStr);
        if (individualClasses.length > 0) {
          const courseClassData = individualClasses.map(
            (className: string) => ({
              courseId: course.id,
              className: className,
            }),
          );

          await prisma.$transaction([
            prisma.courseClass.deleteMany({ where: { courseId: course.id } }),
            prisma.courseClass.createMany({
              data: courseClassData,
              skipDuplicates: true,
            }),
          ]);
        }

        // Delete existing lecturer assignments if updating
        if (existingCourse) {
          await prisma.courseLecturer.deleteMany({
            where: { courseId: course.id },
          });
        }

        // Add lecturers to course - BATCH INSERT
        const lecturerTypes = [
          'PRIMARY_1',
          'PRIMARY_2',
          'EXTERNAL_1',
          'EXTERNAL_2',
        ] as const;

        if (validLecturers.length > 0) {
          const lecturerData = validLecturers.map(
            (lecturer: any, idx: number) => ({
              courseId: course.id,
              lecturerId: lecturer.id,
              lecturerType: lecturerTypes[idx],
            }),
          );

          await prisma.courseLecturer.createMany({
            data: lecturerData,
            skipDuplicates: true,
          });
        }

        // Handle preferred rooms - BATCH INSERT
        const roomsStr = getFieldValue(row, 'rooms', 'Rooms') || '';
        if (roomsStr) {
          // Delete existing room assignments if updating
          if (existingCourse) {
            await prisma.courseRoom.deleteMany({
              where: { courseId: course.id },
            });
          }

          const roomCodes = roomsStr
            .toString()
            .split(',')
            .map((r: string) => r.trim());

          const roomData: any[] = [];
          let priority = 1;

          for (const roomCode of roomCodes) {
            const room = roomCache.get(roomCode.toLowerCase());
            if (room) {
              roomData.push({
                courseId: course.id,
                roomId: room.id,
                priority: Math.min(priority, 5),
              });
              priority++;
            }
          }

          if (roomData.length > 0) {
            await prisma.courseRoom.createMany({
              data: roomData,
              skipDuplicates: true,
            });
          }
        }
      } catch (error: any) {
        stats.failed++;
        stats.errors.push({
          row: rowNum,
          message: error.message,
          data: row,
        });
      }
    }

    return stats;
  }

  // ==================== LECTURERS IMPORT ====================
  async importLecturers(
    buffer: Buffer,
    overwrite: boolean = false,
  ): Promise<ImportStats> {
    const rows = parseExcelFile(buffer);
    const stats: ImportStats = {
      totalRows: rows.length,
      imported: 0,
      updated: 0,
      failed: 0,
      skipped: 0,
      errors: [],
    };

    // Cache lookups
    const prodiCache = new Map<string, any>();
    const allProdi = await prisma.programStudi.findMany();

    for (const prodi of allProdi) {
      prodiCache.set(prodi.name.toLowerCase(), prodi);
      prodiCache.set(prodi.code.toLowerCase(), prodi);
    }

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 2;

      try {
        // Validate required fields
        const codeValue = getFieldValue(row, 'code', 'Code');
        const nameValue = getFieldValue(row, 'name', 'Name');
        const prodiValue = getFieldValue(row, 'prodi', 'Prodi');

        if (!codeValue) {
          throw new Error('code is required');
        }
        if (!nameValue) {
          throw new Error('name is required');
        }
        if (!prodiValue) {
          throw new Error('prodi is required');
        }

        const code = String(codeValue || '').trim();
        const name = String(nameValue || '').trim();
        const prodiName = normalizeProdiName(prodiValue);
        const transitTime =
          parseInt(
            getFieldValue(row, 'transitTime', 'Transit_Time', 'transit_time'),
          ) || 0;
        const maxDailyPeriods =
          parseInt(
            getFieldValue(
              row,
              'maxDailyPeriods',
              'Max_Daily_Periods',
              'max_daily_periods',
            ),
          ) || 8;
        const preferredRoom =
          getFieldValue(
            row,
            'preferredRoom',
            'Prefered_Room',
            'preferred_room',
          ) || null;
        const researchDay =
          getFieldValue(row, 'researchDay', 'Research_Day', 'research_day') ||
          '';
        const preferredTime =
          getFieldValue(
            row,
            'preferredTime',
            'Prefered_Time',
            'preferred_time',
          ) || '';

        // Find prodi
        let prodi = prodiCache.get(prodiName.toLowerCase());
        if (!prodi) {
          for (const [key, value] of prodiCache.entries()) {
            if (
              key.includes(prodiName.toLowerCase()) ||
              prodiName.toLowerCase().includes(key)
            ) {
              prodi = value;
              break;
            }
          }
        }

        if (!prodi) {
          throw new Error(`Program Studi not found: ${prodiName}`);
        }

        // Check if lecturer exists
        const existingLecturer = await prisma.lecturer.findUnique({
          where: { code },
          include: {
            researchDays: true,
            preferredTimes: true,
          },
        });

        if (existingLecturer && !overwrite) {
          stats.skipped++;
          stats.errors.push({
            row: rowNum,
            message: `Lecturer already exists: ${code} (use overwrite=true to update)`,
          });
          continue;
        }

        // Upsert lecturer
        let lecturer;
        if (existingLecturer) {
          lecturer = await prisma.lecturer.update({
            where: { id: existingLecturer.id },
            data: {
              name,
              transitTime,
              maxDailyPeriods,
              preferredRoom,
            },
          });
          stats.updated++;
        } else {
          lecturer = await prisma.lecturer.create({
            data: {
              code,
              name,
              prodiId: prodi.id,
              transitTime,
              maxDailyPeriods,
              preferredRoom,
            },
          });
          stats.imported++;
        }

        // Delete existing research days and preferred times if updating - BATCH DELETE
        if (existingLecturer) {
          await prisma.$transaction([
            prisma.lecturerResearchDay.deleteMany({
              where: { lecturerId: lecturer.id },
            }),
            prisma.lecturerPreferredTime.deleteMany({
              where: { lecturerId: lecturer.id },
            }),
          ]);
        }

        // Collect data for batch insert
        const researchDaysData: any[] = [];
        const preferredTimesData: any[] = [];

        // Add research day
        if (researchDay) {
          const day = parseDay(researchDay.toString());
          if (day) {
            researchDaysData.push({
              lecturerId: lecturer.id,
              day: day as any,
            });
          }
        }

        // Add preferred times
        const preferredTimes = parsePreferredTime(preferredTime.toString());
        for (const time of preferredTimes) {
          preferredTimesData.push({
            lecturerId: lecturer.id,
            day: time.day as any,
            startSlot: time.startSlot,
            endSlot: time.endSlot,
            preferenceLevel: 'HIGH',
          });
        }

        // BATCH INSERT research days and preferred times
        if (researchDaysData.length > 0) {
          await prisma.lecturerResearchDay.createMany({
            data: researchDaysData,
            skipDuplicates: true,
          });
        }
        if (preferredTimesData.length > 0) {
          await prisma.lecturerPreferredTime.createMany({
            data: preferredTimesData,
            skipDuplicates: true,
          });
        }
      } catch (error: any) {
        stats.failed++;
        stats.errors.push({
          row: rowNum,
          message: error.message,
          data: row,
        });
      }
    }

    return stats;
  }

  // ==================== ROOMS IMPORT ====================
  async importRooms(
    buffer: Buffer,
    overwrite: boolean = false,
  ): Promise<ImportStats> {
    const rows = parseExcelFile(buffer);
    const stats: ImportStats = {
      totalRows: rows.length,
      imported: 0,
      updated: 0,
      failed: 0,
      skipped: 0,
      errors: [],
    };

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 2;

      try {
        // Validate required fields
        const codeValue = getFieldValue(row, 'code', 'Code');
        const nameValue = getFieldValue(row, 'name', 'Name');

        if (!codeValue) {
          throw new Error('code is required');
        }
        if (!nameValue) {
          throw new Error('name is required');
        }

        const code = String(codeValue || '').trim();
        const name = String(nameValue || '').trim();
        const type: RoomType = parseRoomType(
          getFieldValue(row, 'type', 'Type') || '',
        ) as RoomType;
        const capacity =
          parseInt(getFieldValue(row, 'capacity', 'Capacity')) || 30;

        // Check if room exists
        const existingRoom = await prisma.room.findUnique({
          where: { code },
        });

        if (existingRoom && !overwrite) {
          stats.skipped++;
          stats.errors.push({
            row: rowNum,
            message: `Room already exists: ${code} (use overwrite=true to update)`,
          });
          continue;
        }

        // Upsert room
        if (existingRoom) {
          await prisma.room.update({
            where: { id: existingRoom.id },
            data: {
              name,
              type,
              capacity,
            },
          });
          stats.updated++;
        } else {
          await prisma.room.create({
            data: {
              code,
              name,
              type,
              capacity,
            },
          });
          stats.imported++;
        }
      } catch (error: any) {
        stats.failed++;
        stats.errors.push({
          row: rowNum,
          message: error.message,
          data: row,
        });
      }
    }

    return stats;
  }

  // ==================== EXPORT ====================
  async exportCourses(query: ExportQueryDto): Promise<Buffer> {
    const where: any = {};

    if (query.prodiId) {
      where.prodiId = query.prodiId;
    }

    if (query.classType) {
      where.classType = query.classType;
    }

    const courses = await prisma.course.findMany({
      where,
      include: {
        prodi: true,
        lecturers: {
          include: {
            lecturer: true,
          },
        },
        rooms: {
          include: {
            room: true,
          },
        },
      },
    });

    const data = courses.map((course) => ({
      prodi: course.prodi.name,
      kelas: course.kelas,
      kodeMatakuliah: course.code,
      mataKuliah: course.name,
      sks: course.sks,
      jenis: course.jenis,
      peserta: course.peserta,
      classType: course.classType,
      shouldOnTheLab: course.shouldOnTheLab ? 'yes' : 'no',
      kodeDosen1:
        course.lecturers.find((l) => l.lecturerType === 'PRIMARY_1')?.lecturer
          .code || '',
      kodeDosen2:
        course.lecturers.find((l) => l.lecturerType === 'PRIMARY_2')?.lecturer
          .code || '',
      kodeDosenProdiLain1:
        course.lecturers.find((l) => l.lecturerType === 'EXTERNAL_1')?.lecturer
          .code || '',
      kodeDosenProdiLain2:
        course.lecturers.find((l) => l.lecturerType === 'EXTERNAL_2')?.lecturer
          .code || '',
      rooms: course.rooms.map((r) => r.room.code).join(', '),
    }));

    return generateExcelBuffer(data, 'Courses');
  }

  async exportLecturers(query: ExportQueryDto): Promise<Buffer> {
    const where: any = {};

    if (query.prodiId) {
      where.prodiId = query.prodiId;
    }

    const lecturers = await prisma.lecturer.findMany({
      where,
      include: {
        prodi: true,
        researchDays: true,
        preferredTimes: true,
      },
    });

    const data = lecturers.map((lecturer) => ({
      prodi: lecturer.prodi.name,
      code: lecturer.code,
      name: lecturer.name,
      transitTime: lecturer.transitTime,
      maxDailyPeriods: lecturer.maxDailyPeriods,
      preferredRoom: lecturer.preferredRoom || '',
      researchDay: lecturer.researchDays.map((d) => d.day).join(', '),
      preferredTime: lecturer.preferredTimes
        .map(
          (t) =>
            `${String(
              Math.floor(((t.startSlot - 1) * 50) / 60 + 7.5).toFixed(0),
            ).padStart(2, '0')}.${String(
              ((t.startSlot - 1) * 50) % 60,
            ).padStart(2, '0')} - ${String(
              Math.floor((t.endSlot * 50) / 60 + 7.5).toFixed(0),
            ).padStart(2, '0')}.${String((t.endSlot * 50) % 60).padStart(
              2,
              '0',
            )} ${t.day}`,
        )
        .join(', '),
    }));

    return generateExcelBuffer(data, 'Lecturers');
  }

  async exportRooms(query: ExportQueryDto): Promise<Buffer> {
    const where: any = {};

    if (query.roomType) {
      where.type = query.roomType;
    }

    const rooms = await prisma.room.findMany({
      where,
    });

    const data = rooms.map((room) => ({
      code: room.code,
      name: room.name,
      type: room.type.toLowerCase(),
      capacity: room.capacity,
    }));

    return generateExcelBuffer(data, 'Rooms');
  }

  // ==================== TEMPLATES ====================
  getCoursesTemplate(): Buffer {
    const data = [
      {
        prodi: 'Informatika',
        kelas: 'IF-3A',
        kodeMatakuliah: 'IF13KA14',
        mataKuliah: 'Kalkulus',
        sks: 3,
        jenis: 'wajib',
        peserta: 35,
        classType: 'pagi',
        shouldOnTheLab: 'no',
        kodeDosen1: 'NGT',
        kodeDosen2: 'PAY',
        kodeDosenProdiLain1: '',
        kodeDosenProdiLain2: '',
        rooms: 'CM-101, CM-102',
      },
      {
        prodi: 'Informatika',
        kelas: 'IF-3B',
        kodeMatakuliah: 'IF13KA15',
        mataKuliah: 'Algoritma',
        sks: 3,
        jenis: 'wajib',
        peserta: 30,
        classType: 'sore',
        shouldOnTheLab: 'yes',
        kodeDosen1: 'NGT',
        kodeDosen2: '',
        kodeDosenProdiLain1: 'EXT01',
        kodeDosenProdiLain2: '',
        rooms: 'Lab-1, Lab-2',
      },
    ];

    return generateExcelBuffer(data, 'Courses Template');
  }

  getLecturersTemplate(): Buffer {
    const data = [
      {
        prodi: 'INFORMATIKA',
        code: 'NGT',
        name: 'Dr. Nama Lengkap',
        transitTime: 15,
        maxDailyPeriods: 4,
        preferredRoom: 'CM-206, CM-207, CM-Lab3',
        researchDay: 'Friday',
        preferredTime: '07.30 - 17.00 Monday, 07.30 - 17.00 Tuesday',
      },
      {
        prodi: 'INFORMATIKA',
        code: 'PAY',
        name: 'Prof. Nama Lengkap 2',
        transitTime: 10,
        maxDailyPeriods: 6,
        preferredRoom: 'CM-101',
        researchDay: 'Wednesday',
        preferredTime: '08.30 - 16.00 Wednesday',
      },
    ];

    return generateExcelBuffer(data, 'Lecturers Template');
  }

  getRoomsTemplate(): Buffer {
    const data = [
      {
        code: 'CM-101',
        name: 'Cendekia Merdeka 101',
        type: 'theory',
        capacity: 40,
      },
      {
        code: 'Lab-1',
        name: 'Laboratorium Multimedia 1',
        type: 'lab_multimedia',
        capacity: 30,
      },
    ];

    return generateExcelBuffer(data, 'Rooms Template');
  }
}
