import { DayOfWeek, PreferenceLevel } from '@sijaku/database';

import { ImportStats } from '../dto/import.dto';
import {
  getFieldValue,
  normalizeProdiName,
  parseDay,
  parsePreferredTime,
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
import { getLecturerImportFieldAliases } from './lecturer-import-export.helper';
import type { PrismaImportClient } from '../types/course-import.types';
import type { ExcelRow } from '../types/import-internal.types';
import type { PreparedLecturerRow } from '../types/lecturer-import.types';

const IMPORT_CHUNK_SIZE = 100;

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function toDayOfWeek(day: string): DayOfWeek {
  return day as DayOfWeek;
}

/**
 * Parses lecturer rows and resolves program studi references while collecting
 * lecturer codes for the later overwrite/existence lookup.
 */
export async function parseLecturerImportRows(
  rows: ExcelRow[],
  prismaClient: PrismaImportClient,
  stats: ImportStats,
): Promise<{
  parsedRows: PreparedLecturerRow[];
  lecturerCodes: Set<string>;
}> {
  const lecturerFieldAliases = getLecturerImportFieldAliases();
  const allProdi = await prismaClient.programStudi.findMany();
  const prodiLookup = buildLookupMap(allProdi);
  const parsedRows: PreparedLecturerRow[] = [];
  const lecturerCodes = new Set<string>();

  rows.forEach((row, index) => {
    const rowNum = index + 2;

    try {
      const codeValue = getRequiredField(
        row,
        'code is required',
        ...lecturerFieldAliases.code,
      );
      const nameValue = getRequiredField(
        row,
        'name is required',
        ...lecturerFieldAliases.name,
      );
      const prodiValue = getRequiredField(
        row,
        'prodi is required',
        ...lecturerFieldAliases.prodi,
      );

      const normalizedProdi = normalizeProdiName(String(prodiValue));
      const prodi = findProgramStudi(prodiLookup, normalizedProdi);

      if (!prodi) {
        throw new Error(`Program Studi not found: ${normalizedProdi}`);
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
            String(getFieldValue(row, ...lecturerFieldAliases.transitTime) || ''),
            10,
          ) || 0,
        maxDailyPeriods:
          parseInt(
            String(
              getFieldValue(row, ...lecturerFieldAliases.maxDailyPeriods) || '',
            ),
            10,
          ) || 8,
        preferredRoom:
          String(getFieldValue(row, ...lecturerFieldAliases.preferredRoom) || '') ||
          null,
        researchDays: (() => {
          const researchDay = getFieldValue(
            row,
            ...lecturerFieldAliases.researchDay,
          );

          if (!researchDay) {
            return [];
          }

          const day = parseDay(String(researchDay));
          return day ? [{ day: toDayOfWeek(day) }] : [];
        })(),
        preferredTimes: parsePreferredTime(
          String(
            getFieldValue(row, ...lecturerFieldAliases.preferredTime) || '',
          ),
        ).map((time) => ({
          day: toDayOfWeek(time.day),
          startSlot: time.startSlot,
          endSlot: time.endSlot,
          preferenceLevel: PreferenceLevel.HIGH,
        })),
      });
    } catch (error: unknown) {
      pushImportError(stats, rowNum, getErrorMessage(error), row);
    }
  });

  return { parsedRows, lecturerCodes };
}

async function persistLecturerImportRows(
  prismaClient: PrismaImportClient,
  parsedRows: PreparedLecturerRow[],
  lecturerCodes: Set<string>,
  overwrite: boolean,
  stats: ImportStats,
): Promise<void> {
  const existingLecturers = lecturerCodes.size
    ? await prismaClient.lecturer.findMany({
        where: { code: { in: Array.from(lecturerCodes) } },
      })
    : [];
  const existingLecturerMap = new Map(
    existingLecturers.map((lecturer) => [
      lecturer.code.toLowerCase(),
      lecturer,
    ]),
  );

  for (const chunk of chunkArray(parsedRows, IMPORT_CHUNK_SIZE)) {
    const touchedLecturerIds = new Set<string>();
    const researchDaysByLecturer = new Map<
      string,
      Array<{ day: DayOfWeek }>
    >();
    const preferredTimesByLecturer = new Map<
      string,
      PreparedLecturerRow['preferredTimes']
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
          ? await prismaClient.lecturer.update({
              where: { id: existingLecturer.id },
              data: {
                name: row.name,
                prodiId: row.prodiId,
                transitTime: row.transitTime,
                maxDailyPeriods: row.maxDailyPeriods,
                preferredRoom: row.preferredRoom,
              },
            })
          : await prismaClient.lecturer.create({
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
      } catch (error: unknown) {
        pushImportError(stats, row.rowNum, getErrorMessage(error), row.row);
      }
    }

    const lecturerIds = Array.from(touchedLecturerIds);

    if (lecturerIds.length === 0) {
      continue;
    }

    await prismaClient.$transaction([
      prismaClient.lecturerResearchDay.deleteMany({
        where: { lecturerId: { in: lecturerIds } },
      }),
      prismaClient.lecturerPreferredTime.deleteMany({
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
      await prismaClient.lecturerResearchDay.createMany({
        data: researchDays,
        skipDuplicates: true,
      });
    }

    if (preferredTimes.length > 0) {
      await prismaClient.lecturerPreferredTime.createMany({
        data: preferredTimes,
        skipDuplicates: true,
      });
    }
  }
}

/**
 * Imports lecturer rows from parsed Excel data and replaces preference child
 * rows for lecturers created or updated in the run.
 */
export async function processLecturerImport(
  rows: ExcelRow[],
  overwrite: boolean,
  prismaClient: PrismaImportClient,
): Promise<ImportStats> {
  const stats = createEmptyStats(rows.length);
  const { parsedRows, lecturerCodes } = await parseLecturerImportRows(
    rows,
    prismaClient,
    stats,
  );

  await persistLecturerImportRows(
    prismaClient,
    parsedRows,
    lecturerCodes,
    overwrite,
    stats,
  );

  return stats;
}
