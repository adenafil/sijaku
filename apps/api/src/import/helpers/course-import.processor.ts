import { ClassType, CourseJenis } from '@sijaku/database';

import { ImportStats } from '../dto/import.dto';
import {
  getFieldValue,
  normalizeProdiName,
  parseClassType,
  parseCourseType,
  parseKelasToClasses,
  parseLabFlag,
} from './excel.helper';
import { buildLookupMap, getRequiredField } from './import-lookup.helper';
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

function splitProdiNames(rawValue: unknown): string[] {
  const seen = new Set<string>();

  return String(rawValue ?? '')
    .split(',')
    .map((value) => normalizeProdiName(value))
    .map((value) => value.trim())
    .filter((value) => value.length > 0)
    .filter((value) => {
      const key = value.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function normalizeClassName(className: string) {
  return className
    .trim()
    .replace(/\s*-\s*/g, '-')
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function getClassPrefix(className: string) {
  const match = normalizeClassName(className).match(/^([A-Z]+)/);
  if (!match) {
    throw new Error(`Cannot derive Program Studi code from class ${className}`);
  }

  return match[1]!;
}

export function buildAudienceSignature(classNames: string[]): string {
  return classNames
    .map((className) => normalizeClassName(className).toLowerCase().replace(/\s+/g, ''))
    .sort((left, right) => left.localeCompare(right))
    .join('::');
}

export function buildCourseKey(code: string, audienceSignature: string): string {
  return `${code.toLowerCase()}::${audienceSignature}`;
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
      const classNames = parseKelasToClasses(String(kelasValue).trim()).map(normalizeClassName);

      const parsed: ParsedCourseImportRow = {
        row,
        rowNum,
        prodiNames: splitProdiNames(prodiValue),
        kelas: classNames.join(', '),
        code: String(codeValue).trim(),
        name: String(nameValue).trim(),
        sks: parseInt(String(sksValue), 10) || 3,
        jenis: parseCourseType(String(getFieldValue(row, 'jenis', 'Jenis') || '')) as CourseJenis,
        peserta:
          parseInt(String(getFieldValue(row, 'peserta', 'Peserta') || ''), 10) || 30,
        classType: parseClassType(
          String(getFieldValue(row, 'classType', 'Class_Type', 'class_type') || ''),
        ) as ClassType,
        shouldOnTheLab: parseLabFlag(
          getFieldValue(row, 'shouldOnTheLab', 'should_on_the_lab', 'Should_On_The_Lab'),
        ),
        classNames,
        lecturerCodes: parseLecturerCodes(
          getFieldValue(row, 'lecturers', 'Lecturers'),
          `${String(codeValue).trim()} - ${classNames.join(', ')}`,
        ),
        roomCodes: String(getFieldValue(row, 'rooms', 'Rooms') || '')
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean),
      };

      if (parsed.prodiNames.length === 0) {
        throw new Error('At least one Program Studi is required');
      }

      parsed.lecturerCodes.forEach((code) => lecturerCodes.add(code.toLowerCase()));
      parsed.roomCodes.forEach((roomCode) => roomCodes.add(roomCode.toLowerCase()));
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
  courseKeys: Array<{ code: string; audienceSignature: string }>;
}> {
  const allProdi = await prismaClient.programStudi.findMany({
    where: { versionId },
  });
  const prodiLookup = buildLookupMap(allProdi);
  const prodiByCode = new Map(allProdi.map((prodi) => [prodi.code.toLowerCase(), prodi]));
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
    rooms.map((room): [string, (typeof rooms)[number]] => [room.code.toLowerCase(), room]),
  );
  const preparedRows: PreparedCourseRow[] = [];
  const courseKeys: Array<{ code: string; audienceSignature: string }> = [];

  parsedRows.forEach((row) => {
    try {
      const declaredProdiIds = new Set<string>();
      row.prodiNames.forEach((prodiName) => {
        const prodi = prodiLookup.get(prodiName.toLowerCase());
        if (!prodi) {
          throw new Error(`Program Studi not found: ${prodiName}`);
        }
        declaredProdiIds.add(prodi.id);
      });

      const classes = row.classNames.map((className, index) => {
        const prodiCode = getClassPrefix(className).toLowerCase();
        const prodi = prodiByCode.get(prodiCode);

        if (!prodi) {
          throw new Error(`Program Studi code not found for class: ${className}`);
        }

        if (!declaredProdiIds.has(prodi.id)) {
          throw new Error(
            `Class ${className} does not match declared Program Studi list ${row.prodiNames.join(', ')}`,
          );
        }

        return {
          className,
          prodiId: prodi.id,
          sortOrder: index + 1,
        };
      });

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

      const audienceSignature = buildAudienceSignature(row.classNames);
      const key = buildCourseKey(row.code, audienceSignature);

      preparedRows.push({
        row: row.row,
        rowNum: row.rowNum,
        key,
        audienceSignature,
        code: row.code,
        kelas: row.kelas,
        name: row.name,
        sks: row.sks,
        jenis: row.jenis,
        peserta: row.peserta,
        classType: row.classType,
        shouldOnTheLab: row.shouldOnTheLab,
        classes,
        lecturers: lecturersForRow,
        rooms: roomsForRow,
      });
      courseKeys.push({ code: row.code, audienceSignature });
    } catch (error: unknown) {
      pushImportError(stats, row.rowNum, getErrorMessage(error), row.row);
    }
  });

  return { preparedRows, courseKeys };
}

export async function persistCourseImportRows(
  prismaClient: PrismaImportClient,
  versionId: string,
  preparedRows: PreparedCourseRow[],
  courseKeys: Array<{ code: string; audienceSignature: string }>,
  overwrite: boolean,
  stats: ImportStats,
): Promise<void> {
  const existingCourses = courseKeys.length
    ? await prismaClient.course.findMany({
        where: {
          OR: courseKeys.map((key) => ({
            versionId,
            code: key.code,
            audienceSignature: key.audienceSignature,
          })),
        },
      })
    : [];

  const existingCourseMap = new Map(
    existingCourses.map((course) => [
      buildCourseKey(course.code, (course as any).audienceSignature),
      course,
    ]),
  );

  for (const chunk of chunkArray(preparedRows, IMPORT_CHUNK_SIZE)) {
    const touchedCourseIds = new Set<string>();
    const classRowsByCourse = new Map<
      string,
      Array<{ className: string; prodiId: string; sortOrder: number }>
    >();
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
                audienceSignature: row.audienceSignature,
                kelas: row.kelas,
                name: row.name,
                sks: row.sks,
                jenis: row.jenis,
                peserta: row.peserta,
                classType: row.classType,
                shouldOnTheLab: row.shouldOnTheLab,
              } as any,
            })
          : await prismaClient.course.create({
              data: {
                versionId,
                audienceSignature: row.audienceSignature,
                kelas: row.kelas,
                code: row.code,
                name: row.name,
                sks: row.sks,
                jenis: row.jenis,
                peserta: row.peserta,
                classType: row.classType,
                shouldOnTheLab: row.shouldOnTheLab,
              } as any,
            });

        if (existingCourse) {
          stats.updated += 1;
        } else {
          stats.imported += 1;
        }

        existingCourseMap.set(row.key, course);
        touchedCourseIds.add(course.id);
        classRowsByCourse.set(course.id, row.classes);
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
      (classRowsByCourse.get(courseId) || []).map((courseClass) => ({
        courseId,
        prodiId: courseClass.prodiId,
        className: courseClass.className,
        sortOrder: courseClass.sortOrder,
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

export async function processCourseImport(
  rows: ExcelRow[],
  overwrite: boolean,
  prismaClient: PrismaImportClient,
  versionId: string,
): Promise<ImportStats> {
  const stats = createEmptyStats(rows.length);
  const { parsedRows, lecturerCodes, roomCodes } = parseCourseImportRows(rows, stats);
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
