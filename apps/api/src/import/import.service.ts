import { Injectable } from '@nestjs/common';
import { ClassType, CourseJenis, RoomType } from '@prisma/client';
import { prisma } from '@sijaku/database';

import { ExportQueryDto, ImportStats } from './dto/import.dto';
import {
  generateExcelBuffer,
  getFieldValue,
  normalizeProdiName,
  parseClassType,
  parseCourseType,
  parseDay,
  parseExcelFile,
  parseKelasToClasses,
  parseLabFlag,
  parsePreferredTime,
  parseRoomType,
} from './helpers/excel.helper';
import {
  COURSE_IMPORT_EXPORT_HEADERS,
  createCourseImportExportRow,
  getCoursesTemplateRows,
  type CourseImportExportRow,
} from './helpers/course-import-export.helper';

const IMPORT_CHUNK_SIZE = 100;

type ExcelRow = Record<string, any>;

type PreparedCourseRow = {
  row: ExcelRow;
  rowNum: number;
  key: string;
  code: string;
  kelas: string;
  name: string;
  prodiId: string;
  sks: number;
  jenis: CourseJenis;
  peserta: number;
  classType: ClassType;
  shouldOnTheLab: boolean;
  classNames: string[];
  lecturers: Array<{
    lecturerId: string;
    lecturerType: 'PRIMARY_1' | 'PRIMARY_2' | 'EXTERNAL_1' | 'EXTERNAL_2';
  }>;
  rooms: Array<{
    roomId: string;
    priority: number;
  }>;
};

type PreparedLecturerRow = {
  row: ExcelRow;
  rowNum: number;
  code: string;
  name: string;
  prodiId: string;
  transitTime: number;
  maxDailyPeriods: number;
  preferredRoom: string | null;
  researchDays: Array<{ day: any }>;
  preferredTimes: Array<{
    day: any;
    startSlot: number;
    endSlot: number;
    preferenceLevel: 'HIGH';
  }>;
};

type PreparedRoomRow = {
  row: ExcelRow;
  rowNum: number;
  code: string;
  name: string;
  type: RoomType;
  capacity: number;
};

function createEmptyStats(totalRows: number): ImportStats {
  return {
    totalRows,
    imported: 0,
    updated: 0,
    failed: 0,
    skipped: 0,
    errors: [],
  };
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

function pushImportError(
  stats: ImportStats,
  rowNum: number,
  message: string,
  row?: ExcelRow,
) {
  stats.failed += 1;
  stats.errors.push({ row: rowNum, message, data: row });
}

function pushSkippedImport(
  stats: ImportStats,
  rowNum: number,
  message: string,
) {
  stats.skipped += 1;
  stats.errors.push({ row: rowNum, message });
}

function createCourseKey(code: string, kelas: string, prodiId: string) {
  return `${code.toLowerCase()}::${kelas.toLowerCase()}::${prodiId}`;
}

function buildLookupMap<T extends { id: string; name?: string; code?: string }>(
  records: T[],
): Map<string, T> {
  const lookup = new Map<string, T>();

  records.forEach((record) => {
    if (record.name) {
      lookup.set(record.name.toLowerCase(), record);
    }
    if (record.code) {
      lookup.set(record.code.toLowerCase(), record);
    }
  });

  return lookup;
}

function findProgramStudi<T extends { id: string; name?: string; code?: string }>(
  lookup: Map<string, T>,
  prodiName: string,
): T | null {
  const normalized = prodiName.toLowerCase();
  const directMatch = lookup.get(normalized);

  if (directMatch) {
    return directMatch;
  }

  for (const [key, value] of lookup.entries()) {
    if (key.includes(normalized) || normalized.includes(key)) {
      return value;
    }
  }

  return null;
}

function getRequiredField(
  row: ExcelRow,
  message: string,
  ...fieldNames: string[]
) {
  const value = getFieldValue(row, ...fieldNames);

  if (value === undefined || value === null || value === '') {
    throw new Error(message);
  }

  return value;
}

@Injectable()
export class ImportService {
  async importCourses(
    buffer: Buffer,
    overwrite: boolean = false,
  ): Promise<ImportStats> {
    const rows = parseExcelFile(buffer);
    const stats = createEmptyStats(rows.length);

    const allProdi = await prisma.programStudi.findMany();
    const prodiLookup = buildLookupMap(allProdi);

    const lecturerCodes = new Set<string>();
    const roomCodes = new Set<string>();
    const parsedRows: Array<{
      row: ExcelRow;
      rowNum: number;
      prodiName: string;
      kelas: string;
      code: string;
      name: string;
      sks: number;
      jenis: CourseJenis;
      peserta: number;
      classType: ClassType;
      shouldOnTheLab: boolean;
      classNames: string[];
      lecturerCodes: Array<{
        lecturerType: 'PRIMARY_1' | 'PRIMARY_2' | 'EXTERNAL_1' | 'EXTERNAL_2';
        code: string;
      }>;
      roomCodes: string[];
    }> = [];

    rows.forEach((row, index) => {
      const rowNum = index + 2;

      try {
        const prodiValue = getRequiredField(row, 'prodi is required', 'prodi', 'Prodi');
        const kelasValue = getRequiredField(row, 'kelas is required', 'kelas', 'Kelas');
        const codeValue = getRequiredField(
          row,
          'kodeMatakuliah is required',
          'kodeMatakuliah',
          'Kode_Matakuliah',
          'kode_matakuliah',
        );
        const nameValue = getRequiredField(
          row,
          'mataKuliah is required',
          'mataKuliah',
          'Mata_Kuliah',
          'mata_kuliah',
        );
        const sksValue = getRequiredField(row, 'sks is required', 'sks', 'SKS');

        const parsed = {
          row,
          rowNum,
          prodiName: normalizeProdiName(prodiValue),
          kelas: String(kelasValue).trim(),
          code: String(codeValue).trim(),
          name: String(nameValue).trim(),
          sks: parseInt(sksValue, 10) || 3,
          jenis: parseCourseType(getFieldValue(row, 'jenis', 'Jenis')) as CourseJenis,
          peserta: parseInt(getFieldValue(row, 'peserta', 'Peserta'), 10) || 30,
          classType: parseClassType(
            getFieldValue(row, 'classType', 'Class_Type', 'class_type'),
          ) as ClassType,
          shouldOnTheLab: parseLabFlag(
            getFieldValue(
              row,
              'shouldOnTheLab',
              'should_on_the_lab',
              'Should_On_The_Lab',
            ),
          ),
          classNames: parseKelasToClasses(String(kelasValue).trim()),
          lecturerCodes: [
            {
              lecturerType: 'PRIMARY_1' as const,
              code: String(
                getFieldValue(row, 'kodeDosen1', 'Kode_Dosen1', 'kode_dosen1') || '',
              ).trim(),
            },
            {
              lecturerType: 'PRIMARY_2' as const,
              code: String(
                getFieldValue(row, 'kodeDosen2', 'Kode_Dosen2', 'kode_dosen2') || '',
              ).trim(),
            },
            {
              lecturerType: 'EXTERNAL_1' as const,
              code: String(
                getFieldValue(
                  row,
                  'kodeDosenProdiLain1',
                  'Kode_Dosen_Prodi_Lain1',
                  'kode_dosen_prodi_lain1',
                ) || '',
              ).trim(),
            },
            {
              lecturerType: 'EXTERNAL_2' as const,
              code: String(
                getFieldValue(
                  row,
                  'kodeDosenProdiLain2',
                  'Kode_Dosen_Prodi_Lain2',
                  'kode_dosen_prodi_lain2',
                ) || '',
              ).trim(),
            },
          ].filter((assignment) => assignment.code),
          roomCodes: String(getFieldValue(row, 'rooms', 'Rooms') || '')
            .split(',')
            .map((value) => value.trim())
            .filter(Boolean),
        };

        parsed.lecturerCodes.forEach((assignment) => lecturerCodes.add(assignment.code.toLowerCase()));
        parsed.roomCodes.forEach((roomCode) => roomCodes.add(roomCode.toLowerCase()));
        parsedRows.push(parsed);
      } catch (error: any) {
        pushImportError(stats, rowNum, error.message, row);
      }
    });

    const [lecturers, rooms] = await Promise.all([
      lecturerCodes.size > 0
        ? prisma.lecturer.findMany({
            where: { code: { in: Array.from(lecturerCodes) } },
          })
        : Promise.resolve([]),
      roomCodes.size > 0
        ? prisma.room.findMany({
            where: { code: { in: Array.from(roomCodes) } },
          })
        : Promise.resolve([]),
    ]);

    const lecturerLookup = new Map<string, (typeof lecturers)[number]>(
      lecturers.map(
        (lecturer): [string, (typeof lecturers)[number]] => [
          lecturer.code.toLowerCase(),
          lecturer,
        ],
      ),
    );
    const roomLookup = new Map<string, (typeof rooms)[number]>(
      rooms.map(
        (room): [string, (typeof rooms)[number]] => [room.code.toLowerCase(), room],
      ),
    );

    const preparedRows: PreparedCourseRow[] = [];
    const courseKeys: Array<{ code: string; kelas: string; prodiId: string }> = [];

    parsedRows.forEach((row) => {
      try {
        const prodi = findProgramStudi(prodiLookup, row.prodiName);

        if (!prodi) {
          throw new Error(`Program Studi not found: ${row.prodiName}`);
        }

        const lecturersForRow = row.lecturerCodes.map((assignment) => {
          const lecturer = lecturerLookup.get(assignment.code.toLowerCase());

          if (!lecturer) {
            throw new Error(`Lecturer not found: ${assignment.code}`);
          }

          return {
            lecturerId: lecturer.id,
            lecturerType: assignment.lecturerType,
          };
        });

        const roomsForRow = row.roomCodes.map((roomCode, index) => {
          const room = roomLookup.get(roomCode.toLowerCase());

          if (!room) {
            throw new Error(`Room not found: ${roomCode}`);
          }

          return {
            roomId: room.id,
            priority: Math.min(index + 1, 5),
          };
        });

        const key = createCourseKey(row.code, row.kelas, prodi.id);

        preparedRows.push({
          row: row.row,
          rowNum: row.rowNum,
          key,
          code: row.code,
          kelas: row.kelas,
          name: row.name,
          prodiId: prodi.id,
          sks: row.sks,
          jenis: row.jenis,
          peserta: row.peserta,
          classType: row.classType,
          shouldOnTheLab: row.shouldOnTheLab,
          classNames: row.classNames,
          lecturers: lecturersForRow,
          rooms: roomsForRow,
        });
        courseKeys.push({ code: row.code, kelas: row.kelas, prodiId: prodi.id });
      } catch (error: any) {
        pushImportError(stats, row.rowNum, error.message, row.row);
      }
    });

    const existingCourses = courseKeys.length
      ? await prisma.course.findMany({
          where: {
            OR: courseKeys.map((key) => ({
              code: key.code,
              kelas: key.kelas,
              prodiId: key.prodiId,
            })),
          },
        })
      : [];
    const existingCourseMap = new Map(
      existingCourses.map((course) => [
        createCourseKey(course.code, course.kelas, course.prodiId),
        course,
      ]),
    );

    for (const chunk of chunkArray(preparedRows, IMPORT_CHUNK_SIZE)) {
      const touchedCourseIds = new Set<string>();
      const classRowsByCourse = new Map<string, string[]>();
      const lecturerRowsByCourse = new Map<
        string,
        Array<{ lecturerId: string; lecturerType: string }>
      >();
      const roomRowsByCourse = new Map<
        string,
        Array<{ roomId: string; priority: number }>
      >();

      for (const row of chunk) {
        const existingCourse = existingCourseMap.get(row.key);

        if (existingCourse && !overwrite) {
          pushSkippedImport(
            stats,
            row.rowNum,
            `Course already exists: ${row.code} - ${row.kelas} (use overwrite=true to update)`,
          );
          continue;
        }

        try {
          const course = existingCourse
            ? await prisma.course.update({
                where: { id: existingCourse.id },
                data: {
                  name: row.name,
                  sks: row.sks,
                  jenis: row.jenis,
                  peserta: row.peserta,
                  classType: row.classType,
                  shouldOnTheLab: row.shouldOnTheLab,
                },
              })
            : await prisma.course.create({
                data: {
                  prodiId: row.prodiId,
                  kelas: row.kelas,
                  code: row.code,
                  name: row.name,
                  sks: row.sks,
                  jenis: row.jenis,
                  peserta: row.peserta,
                  classType: row.classType,
                  shouldOnTheLab: row.shouldOnTheLab,
                },
              });

          if (existingCourse) {
            stats.updated += 1;
          } else {
            stats.imported += 1;
          }

          existingCourseMap.set(row.key, course);
          touchedCourseIds.add(course.id);
          classRowsByCourse.set(course.id, row.classNames);
          lecturerRowsByCourse.set(course.id, row.lecturers);
          roomRowsByCourse.set(course.id, row.rooms);
        } catch (error: any) {
          pushImportError(stats, row.rowNum, error.message, row.row);
        }
      }

      const courseIds = Array.from(touchedCourseIds);

      if (courseIds.length === 0) {
        continue;
      }

      await prisma.$transaction([
        prisma.courseClass.deleteMany({
          where: { courseId: { in: courseIds } },
        }),
        prisma.courseLecturer.deleteMany({
          where: { courseId: { in: courseIds } },
        }),
        prisma.courseRoom.deleteMany({
          where: { courseId: { in: courseIds } },
        }),
      ]);

      const classRows = courseIds.flatMap((courseId) =>
        (classRowsByCourse.get(courseId) || []).map((className) => ({
          courseId,
          className,
        })),
      );
      const lecturerRows = courseIds.flatMap((courseId) =>
        (lecturerRowsByCourse.get(courseId) || []).map((lecturer) => ({
          courseId,
          lecturerId: lecturer.lecturerId,
          lecturerType: lecturer.lecturerType as any,
        })),
      );
      const roomRows = courseIds.flatMap((courseId) =>
        (roomRowsByCourse.get(courseId) || []).map((room) => ({
          courseId,
          roomId: room.roomId,
          priority: room.priority,
        })),
      );

      if (classRows.length > 0) {
        await prisma.courseClass.createMany({
          data: classRows,
          skipDuplicates: true,
        });
      }

      if (lecturerRows.length > 0) {
        await prisma.courseLecturer.createMany({
          data: lecturerRows,
          skipDuplicates: true,
        });
      }

      if (roomRows.length > 0) {
        await prisma.courseRoom.createMany({
          data: roomRows,
          skipDuplicates: true,
        });
      }
    }

    return stats;
  }

  async importLecturers(
    buffer: Buffer,
    overwrite: boolean = false,
  ): Promise<ImportStats> {
    const rows = parseExcelFile(buffer);
    const stats = createEmptyStats(rows.length);

    const allProdi = await prisma.programStudi.findMany();
    const prodiLookup = buildLookupMap(allProdi);

    const parsedRows: PreparedLecturerRow[] = [];
    const lecturerCodes = new Set<string>();

    rows.forEach((row, index) => {
      const rowNum = index + 2;

      try {
        const codeValue = getRequiredField(row, 'code is required', 'code', 'Code');
        const nameValue = getRequiredField(row, 'name is required', 'name', 'Name');
        const prodiValue = getRequiredField(row, 'prodi is required', 'prodi', 'Prodi');

        const prodi = findProgramStudi(
          prodiLookup,
          normalizeProdiName(String(prodiValue)),
        );

        if (!prodi) {
          throw new Error(`Program Studi not found: ${normalizeProdiName(String(prodiValue))}`);
        }

        const code = String(codeValue).trim();
        lecturerCodes.add(code.toLowerCase());

        parsedRows.push({
          row,
          rowNum,
          code,
          name: String(nameValue).trim(),
          prodiId: prodi.id,
          transitTime:
            parseInt(
              getFieldValue(row, 'transitTime', 'Transit_Time', 'transit_time'),
              10,
            ) || 0,
          maxDailyPeriods:
            parseInt(
              getFieldValue(
                row,
                'maxDailyPeriods',
                'Max_Daily_Periods',
                'max_daily_periods',
              ),
              10,
            ) || 8,
          preferredRoom:
            getFieldValue(
              row,
              'preferredRoom',
              'Prefered_Room',
              'preferred_room',
            ) || null,
          researchDays: (() => {
            const researchDay = getFieldValue(
              row,
              'researchDay',
              'Research_Day',
              'research_day',
            );

            if (!researchDay) {
              return [];
            }

            const day = parseDay(String(researchDay));
            return day ? [{ day }] : [];
          })(),
          preferredTimes: parsePreferredTime(
            String(
              getFieldValue(
                row,
                'preferredTime',
                'Prefered_Time',
                'preferred_time',
              ) || '',
            ),
          ).map((time) => ({
            day: time.day as any,
            startSlot: time.startSlot,
            endSlot: time.endSlot,
            preferenceLevel: 'HIGH' as const,
          })),
        });
      } catch (error: any) {
        pushImportError(stats, rowNum, error.message, row);
      }
    });

    const existingLecturers = lecturerCodes.size
      ? await prisma.lecturer.findMany({
          where: { code: { in: Array.from(lecturerCodes) } },
        })
      : [];
    const existingLecturerMap = new Map(
      existingLecturers.map((lecturer) => [lecturer.code.toLowerCase(), lecturer]),
    );

    for (const chunk of chunkArray(parsedRows, IMPORT_CHUNK_SIZE)) {
      const touchedLecturerIds = new Set<string>();
      const researchDaysByLecturer = new Map<string, Array<{ day: any }>>();
      const preferredTimesByLecturer = new Map<
        string,
        Array<{
          day: any;
          startSlot: number;
          endSlot: number;
          preferenceLevel: 'HIGH';
        }>
      >();

      for (const row of chunk) {
        const existingLecturer = existingLecturerMap.get(row.code.toLowerCase());

        if (existingLecturer && !overwrite) {
          pushSkippedImport(
            stats,
            row.rowNum,
            `Lecturer already exists: ${row.code} (use overwrite=true to update)`,
          );
          continue;
        }

        try {
          const lecturer = existingLecturer
            ? await prisma.lecturer.update({
                where: { id: existingLecturer.id },
                data: {
                  name: row.name,
                  prodiId: row.prodiId,
                  transitTime: row.transitTime,
                  maxDailyPeriods: row.maxDailyPeriods,
                  preferredRoom: row.preferredRoom,
                },
              })
            : await prisma.lecturer.create({
                data: {
                  code: row.code,
                  name: row.name,
                  prodiId: row.prodiId,
                  transitTime: row.transitTime,
                  maxDailyPeriods: row.maxDailyPeriods,
                  preferredRoom: row.preferredRoom,
                },
              });

          if (existingLecturer) {
            stats.updated += 1;
          } else {
            stats.imported += 1;
          }

          existingLecturerMap.set(row.code.toLowerCase(), lecturer);
          touchedLecturerIds.add(lecturer.id);
          researchDaysByLecturer.set(lecturer.id, row.researchDays);
          preferredTimesByLecturer.set(lecturer.id, row.preferredTimes);
        } catch (error: any) {
          pushImportError(stats, row.rowNum, error.message, row.row);
        }
      }

      const lecturerIds = Array.from(touchedLecturerIds);

      if (lecturerIds.length === 0) {
        continue;
      }

      await prisma.$transaction([
        prisma.lecturerResearchDay.deleteMany({
          where: { lecturerId: { in: lecturerIds } },
        }),
        prisma.lecturerPreferredTime.deleteMany({
          where: { lecturerId: { in: lecturerIds } },
        }),
      ]);

      const researchDays = lecturerIds.flatMap((lecturerId) =>
        (researchDaysByLecturer.get(lecturerId) || []).map((researchDay) => ({
          lecturerId,
          day: researchDay.day,
        })),
      );
      const preferredTimes = lecturerIds.flatMap((lecturerId) =>
        (preferredTimesByLecturer.get(lecturerId) || []).map((time) => ({
          lecturerId,
          day: time.day,
          startSlot: time.startSlot,
          endSlot: time.endSlot,
          preferenceLevel: time.preferenceLevel,
        })),
      );

      if (researchDays.length > 0) {
        await prisma.lecturerResearchDay.createMany({
          data: researchDays,
          skipDuplicates: true,
        });
      }

      if (preferredTimes.length > 0) {
        await prisma.lecturerPreferredTime.createMany({
          data: preferredTimes,
          skipDuplicates: true,
        });
      }
    }

    return stats;
  }

  async importRooms(
    buffer: Buffer,
    overwrite: boolean = false,
  ): Promise<ImportStats> {
    const rows = parseExcelFile(buffer);
    const stats = createEmptyStats(rows.length);

    const parsedRows: PreparedRoomRow[] = [];
    const roomCodes = new Set<string>();

    rows.forEach((row, index) => {
      const rowNum = index + 2;

      try {
        const codeValue = getRequiredField(row, 'code is required', 'code', 'Code');
        const nameValue = getRequiredField(row, 'name is required', 'name', 'Name');
        const code = String(codeValue).trim();

        roomCodes.add(code.toLowerCase());
        parsedRows.push({
          row,
          rowNum,
          code,
          name: String(nameValue).trim(),
          type: parseRoomType(getFieldValue(row, 'type', 'Type') || '') as RoomType,
          capacity: parseInt(getFieldValue(row, 'capacity', 'Capacity'), 10) || 30,
        });
      } catch (error: any) {
        pushImportError(stats, rowNum, error.message, row);
      }
    });

    const existingRooms = roomCodes.size
      ? await prisma.room.findMany({
          where: { code: { in: Array.from(roomCodes) } },
        })
      : [];
    const existingRoomMap = new Map(
      existingRooms.map((room) => [room.code.toLowerCase(), room]),
    );

    for (const chunk of chunkArray(parsedRows, IMPORT_CHUNK_SIZE)) {
      for (const row of chunk) {
        const existingRoom = existingRoomMap.get(row.code.toLowerCase());

        if (existingRoom && !overwrite) {
          pushSkippedImport(
            stats,
            row.rowNum,
            `Room already exists: ${row.code} (use overwrite=true to update)`,
          );
          continue;
        }

        try {
          const room = existingRoom
            ? await prisma.room.update({
                where: { id: existingRoom.id },
                data: {
                  name: row.name,
                  type: row.type,
                  capacity: row.capacity,
                },
              })
            : await prisma.room.create({
                data: {
                  code: row.code,
                  name: row.name,
                  type: row.type,
                  capacity: row.capacity,
                },
              });

          if (existingRoom) {
            stats.updated += 1;
          } else {
            stats.imported += 1;
          }

          existingRoomMap.set(row.code.toLowerCase(), room);
        } catch (error: any) {
          pushImportError(stats, row.rowNum, error.message, row.row);
        }
      }
    }

    return stats;
  }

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

    const data: CourseImportExportRow[] = courses.map((course) =>
      createCourseImportExportRow(course),
    );

    return generateExcelBuffer(data, 'Courses', [...COURSE_IMPORT_EXPORT_HEADERS]);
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

  getCoursesTemplate(): Buffer {
    const data: CourseImportExportRow[] = getCoursesTemplateRows();

    return generateExcelBuffer(
      data,
      'Courses Template',
      [...COURSE_IMPORT_EXPORT_HEADERS],
    );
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
