import { DayOfWeek } from '@sijaku/database';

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
 * Parses raw lecturer import rows into normalized lecturer payloads for the
 * persistence phase.
 *
 * The parser loads all `programStudi` records, builds a lookup map, and then
 * processes each Excel row using the accepted lecturer field aliases. For each
 * valid row it:
 * - reads required fields such as code, name, and prodi
 * - resolves the imported prodi label to a real `programStudi` record
 * - normalizes lecturer fields into the internal `PreparedLecturerRow` shape
 * - collects lowercase lecturer codes for later existence/overwrite lookup
 *
 * Invalid rows do not stop the import. Their failures are recorded in `stats`
 * and parsing continues with the remaining rows.
 *
 * @param rows - Raw lecturer rows read from the import spreadsheet.
 * @param prismaClient - Prisma client used to resolve `programStudi` references.
 * @param stats - Mutable import statistics accumulator used for row-level
 * error reporting.
 * @returns Parsed lecturer rows plus the lowercase lecturer codes collected for
 * the persistence lookup stage.
 *
 * @example
 * ```ts
 * const stats = createEmptyStats(rows.length);
 * const { parsedRows, lecturerCodes } = await parseLecturerImportRows(
 *   [
 *     {
 *       Prodi: 'Informatika',
 *       Code: 'NGT',
 *       Name: 'Dr. Nama',
 *       Prefered_Time: '07.30 - 17.00 Monday',
 *       Research_Day: 'Friday',
 *       Transit_Time: '15',
 *       Max_Daily_Periods: '9',
 *       Prefered_Room: 'CM-206',
 *     },
 *   ],
 *   prismaClient,
 *   stats,
 * );
 *
 * console.log(parsedRows[0]?.prodiId);
 * console.log(parsedRows[0]?.preferredTimes);
 * console.log(lecturerCodes.has('ngt')); // true
 * ```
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
        })),
      });
    } catch (error: unknown) {
      pushImportError(stats, rowNum, getErrorMessage(error), row);
    }
  });

  return { parsedRows, lecturerCodes };
}

/**
 * Persists parsed lecturer rows by creating new lecturers or updating existing
 * ones, then replacing their preference child rows for the lecturers touched in
 * the current chunk.
 *
 * The function first loads existing lecturers for the collected
 * `lecturerCodes`, then processes `parsedRows` in batches. For each row, it:
 * - skips the row when the lecturer already exists and overwrite mode is disabled
 * - updates the lecturer when overwrite mode is enabled
 * - creates a new lecturer when no existing record is found
 *
 * After each chunk, it refreshes dependent preference data only for lecturers
 * created or updated in that chunk by:
 * - deleting existing `lecturerResearchDay` rows
 * - deleting existing `lecturerPreferredTime` rows
 * - recreating both of them from the parsed import payload
 *
 * Import statistics are mutated in place:
 * - `stats.imported` increases for newly created lecturers
 * - `stats.updated` increases for overwritten lecturers
 * - `stats.skipped` and `stats.errors` are updated for skipped rows
 * - `stats.failed` and `stats.errors` are updated when persistence throws
 *
 * @param prismaClient - Prisma client used to query and persist lecturer data.
 * @param parsedRows - Normalized lecturer rows produced by
 * `parseLecturerImportRows`.
 * @param lecturerCodes - Lowercase lecturer codes collected for
 * existing-lecturer lookup.
 * @param overwrite - Whether existing lecturers should be updated instead of skipped.
 * @param stats - Mutable import statistics accumulator.
 * @returns A promise that resolves when all lecturer rows and their dependent
 * preference rows have been processed.
 *
 * @example
 * ```ts
 * const stats = createEmptyStats(rows.length);
 * const { parsedRows, lecturerCodes } = await parseLecturerImportRows(
 *   rows,
 *   prismaClient,
 *   stats,
 * );
 *
 * await persistLecturerImportRows(
 *   prismaClient,
 *   parsedRows,
 *   lecturerCodes,
 *   true,
 *   stats,
 * );
 *
 * console.log(stats.imported);
 * console.log(stats.updated);
 * console.log(stats.skipped);
 * ```
 */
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
 * Processes a lecturer import file from raw Excel rows into persisted lecturer
 * records and their preference child rows.
 *
 * This function is the lecturer-import facade used by the import service. It
 * orchestrates the full flow by:
 * - creating the initial `ImportStats` object
 * - parsing raw Excel rows into normalized lecturer payloads
 * - resolving `programStudi` references from imported prodi labels
 * - persisting lecturer rows with create, update, skip, and error handling
 * - replacing research-day and preferred-time child rows for touched lecturers
 *
 * The returned `stats` object summarizes the import result, including imported,
 * updated, skipped, and failed row counts plus row-level diagnostics.
 *
 * @param rows - Raw lecturer rows read from the import spreadsheet.
 * @param overwrite - Whether existing lecturers should be updated instead of skipped.
 * @param prismaClient - Prisma client used for lecturer persistence and prodi lookup.
 * @returns Import statistics describing the final outcome of the lecturer import.
 *
 * @example
 * ```ts
 * const stats = await processLecturerImport(
 *   [
 *     {
 *       Prodi: 'Informatika',
 *       Code: 'NGT',
 *       Name: 'Dr. Nama',
 *       Prefered_Time: '07.30 - 17.00 Monday',
 *       Research_Day: 'Friday',
 *       Transit_Time: '15',
 *       Max_Daily_Periods: '9',
 *       Prefered_Room: 'CM-206',
 *     },
 *   ],
 *   false,
 *   prismaClient,
 * );
 *
 * console.log(stats.totalRows); // 1
 * console.log(stats.imported);
 * console.log(stats.updated);
 * console.log(stats.skipped);
 * console.log(stats.failed);
 * ```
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
