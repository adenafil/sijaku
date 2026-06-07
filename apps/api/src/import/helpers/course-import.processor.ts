import {
  ClassType,
  CourseJenis,
} from '@sijaku/database';

import { ImportStats } from '../dto/import.dto';
import {
  getFieldValue,
  normalizeProdiName,
  parseClassType,
  parseCourseType,
  parseKelasToClasses,
  parseLabFlag,
} from './excel.helper';
import {
  buildLookupMap,
  findProgramStudi,
  getRequiredField,
} from './import-lookup.helper';
import {
  chunkArray,
  createEmptyStats,
  pushImportError,
  pushSkippedImport,
} from './import-stats.helper';
import type {
  ParsedCourseImportRow,
  PreparedCourseRow,
  PrismaImportClient,
} from '../types/course-import.types';
import type { ExcelRow } from '../types/import-internal.types';

const IMPORT_CHUNK_SIZE = 100;

function parseLecturerCodes(rawValue: unknown, courseLabel: string): string[] {
  const lecturerCodes = String(rawValue ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  if (lecturerCodes.length === 0) {
    throw new Error(`At least one lecturer is required for course ${courseLabel}`);
  }

  const normalizedCodes = lecturerCodes.map((code) => code.toLowerCase());
  if (new Set(normalizedCodes).size !== normalizedCodes.length) {
    throw new Error(`Duplicate lecturer codes are not allowed for course ${courseLabel}`);
  }

  return lecturerCodes;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function buildCourseKey(
  code: string,
  kelas: string,
  prodiId: string,
): string {
  return `${code.toLowerCase()}::${kelas.toLowerCase()}::${prodiId}`;
}

function parseCourseImportRows(
  rows: ExcelRow[],
  stats: ImportStats,
): {
  parsedRows: ParsedCourseImportRow[];
  lecturerCodes: Set<string>;
  roomCodes: Set<string>;
} {
  const lecturerCodes = new Set<string>();
  const roomCodes = new Set<string>();
  const parsedRows: ParsedCourseImportRow[] = [];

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
        prodiName: normalizeProdiName(String(prodiValue)),
        kelas: String(kelasValue).trim(),
        code: String(codeValue).trim(),
        name: String(nameValue).trim(),
        sks: parseInt(String(sksValue), 10) || 3,
        jenis: parseCourseType(
          String(getFieldValue(row, 'jenis', 'Jenis') || ''),
        ) as CourseJenis,
        peserta:
          parseInt(String(getFieldValue(row, 'peserta', 'Peserta') || ''), 10) ||
          30,
        classType: parseClassType(
          String(
            getFieldValue(row, 'classType', 'Class_Type', 'class_type') || '',
          ),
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
        lecturerCodes: parseLecturerCodes(
          getFieldValue(row, 'lecturers', 'Lecturers'),
          `${String(codeValue).trim()} - ${String(kelasValue).trim()}`,
        ),
        roomCodes: String(getFieldValue(row, 'rooms', 'Rooms') || '')
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean),
      };

      parsed.lecturerCodes.forEach((code) => lecturerCodes.add(code.toLowerCase()));
      parsed.roomCodes.forEach((roomCode) =>
        roomCodes.add(roomCode.toLowerCase()),
      );
      parsedRows.push(parsed);
    } catch (error: unknown) {
      pushImportError(stats, rowNum, getErrorMessage(error), row);
    }
  });

  return { parsedRows, lecturerCodes, roomCodes };
}

async function resolveCourseImportRows(
  prismaClient: PrismaImportClient,
  versionId: string,
  parsedRows: ParsedCourseImportRow[],
  lecturerCodes: Set<string>,
  roomCodes: Set<string>,
  stats: ImportStats,
): Promise<{
  preparedRows: PreparedCourseRow[];
  courseKeys: Array<{ code: string; kelas: string; prodiId: string }>;
}> {
  const allProdi = await prismaClient.programStudi.findMany({
    where: { versionId },
  });
  const prodiLookup = buildLookupMap(allProdi);
  const [lecturers, rooms] = await Promise.all([
    lecturerCodes.size > 0
      ? prismaClient.lecturer.findMany({
          where: { versionId, code: { in: Array.from(lecturerCodes) } },
        })
      : Promise.resolve([]),
    roomCodes.size > 0
      ? prismaClient.room.findMany({
          where: { versionId, code: { in: Array.from(roomCodes) } },
        })
      : Promise.resolve([]),
  ]);

  const lecturerLookup = new Map<string, (typeof lecturers)[number]>(
    lecturers.map((lecturer): [string, (typeof lecturers)[number]] => [
      lecturer.code.toLowerCase(),
      lecturer,
    ]),
  );
  const roomLookup = new Map<string, (typeof rooms)[number]>(
    rooms.map((room): [string, (typeof rooms)[number]] => [
      room.code.toLowerCase(),
      room,
    ]),
  );
  const preparedRows: PreparedCourseRow[] = [];
  const courseKeys: Array<{ code: string; kelas: string; prodiId: string }> = [];

  parsedRows.forEach((row) => {
    try {
      const prodi = findProgramStudi(prodiLookup, row.prodiName);

      if (!prodi) {
        throw new Error(`Program Studi not found: ${row.prodiName}`);
      }

      const lecturersForRow = row.lecturerCodes.map((lecturerCode, index) => {
        const lecturer = lecturerLookup.get(lecturerCode.toLowerCase());

        if (!lecturer) {
          throw new Error(`Lecturer not found: ${lecturerCode}`);
        }

        return {
          lecturerId: lecturer.id,
          position: index + 1,
        };
      });

      const roomsForRow = row.roomCodes.map((roomCode) => {
        const room = roomLookup.get(roomCode.toLowerCase());

        if (!room) {
          throw new Error(`Room not found: ${roomCode}`);
        }

        return {
          roomId: room.id,
        };
      });

      const key = buildCourseKey(row.code, row.kelas, prodi.id);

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
    } catch (error: unknown) {
      pushImportError(stats, row.rowNum, getErrorMessage(error), row.row);
    }
  });

  return { preparedRows, courseKeys };
}

/**
 * Persists prepared course imports and replaces dependent class, lecturer, and
 * room rows only for courses created or updated in the current run.
 */
export async function persistCourseImportRows(
  prismaClient: PrismaImportClient,
  versionId: string,
  preparedRows: PreparedCourseRow[],
  courseKeys: Array<{ code: string; kelas: string; prodiId: string }>,
  overwrite: boolean,
  stats: ImportStats,
): Promise<void> {
  const existingCourses = courseKeys.length
    ? await prismaClient.course.findMany({
        where: {
          OR: courseKeys.map((key) => ({
            versionId,
            code: key.code,
            kelas: key.kelas,
            prodiId: key.prodiId,
          })),
        },
      })
    : [];
  const existingCourseMap = new Map(
    existingCourses.map((course) => [
      buildCourseKey(course.code, course.kelas, course.prodiId),
      course,
    ]),
  );

  for (const chunk of chunkArray(preparedRows, IMPORT_CHUNK_SIZE)) {
    const touchedCourseIds = new Set<string>();
    const classRowsByCourse = new Map<string, string[]>();
    const lecturerRowsByCourse = new Map<
      string,
      Array<{ lecturerId: string; position: number }>
    >();
    const roomRowsByCourse = new Map<string, Array<{ roomId: string }>>();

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
          ? await prismaClient.course.update({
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
          : await prismaClient.course.create({
              data: {
                versionId,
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
      } catch (error: unknown) {
        pushImportError(stats, row.rowNum, getErrorMessage(error), row.row);
      }
    }

    const courseIds = Array.from(touchedCourseIds);

    if (courseIds.length === 0) {
      continue;
    }

    await prismaClient.$transaction([
      prismaClient.courseClass.deleteMany({
        where: { courseId: { in: courseIds } },
      }),
      prismaClient.courseLecturer.deleteMany({
        where: { courseId: { in: courseIds } },
      }),
      prismaClient.courseRoom.deleteMany({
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
        position: lecturer.position,
      })),
    );
    const roomRows = courseIds.flatMap((courseId) =>
      (roomRowsByCourse.get(courseId) || []).map((room) => ({
        courseId,
        roomId: room.roomId,
      })),
    );

    if (classRows.length > 0) {
      await prismaClient.courseClass.createMany({
        data: classRows,
        skipDuplicates: true,
      });
    }

    if (lecturerRows.length > 0) {
      await prismaClient.courseLecturer.createMany({
        data: lecturerRows,
        skipDuplicates: true,
      });
    }

    if (roomRows.length > 0) {
      await prismaClient.courseRoom.createMany({
        data: roomRows,
        skipDuplicates: true,
      });
    }
  }
}

/**
 * Imports course rows from parsed Excel data, resolving prodi, lecturer, and
 * room references before persisting parent and child rows.
 */
export async function processCourseImport(
  rows: ExcelRow[],
  overwrite: boolean,
  prismaClient: PrismaImportClient,
  versionId: string,
): Promise<ImportStats> {
  const stats = createEmptyStats(rows.length);
  const { parsedRows, lecturerCodes, roomCodes } = parseCourseImportRows(
    rows,
    stats,
  );
  const { preparedRows, courseKeys } = await resolveCourseImportRows(
    prismaClient,
    versionId,
    parsedRows,
    lecturerCodes,
    roomCodes,
    stats,
  );

  await persistCourseImportRows(
    prismaClient,
    versionId,
    preparedRows,
    courseKeys,
    overwrite,
    stats,
  );

  return stats;
}
