import { DayOfWeek } from '@sijaku/database';

import { ImportStats } from '../dto/import.dto';
import {
  getFieldValue,
  normalizeProdiName,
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

export async function parseLecturerImportRows(
  rows: ExcelRow[],
  prismaClient: PrismaImportClient,
  versionId: string,
  stats: ImportStats,
): Promise<{
  parsedRows: PreparedLecturerRow[];
  lecturerCodes: Set<string>;
}> {
  const lecturerFieldAliases = getLecturerImportFieldAliases();
  const allProdi = await prismaClient.programStudi.findMany({
    where: { versionId },
  });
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
        unavailabilities: parsePreferredTime(
          String(getFieldValue(row, ...lecturerFieldAliases.unavailability) || ''),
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

async function persistLecturerImportRows(
  prismaClient: PrismaImportClient,
  versionId: string,
  parsedRows: PreparedLecturerRow[],
  lecturerCodes: Set<string>,
  overwrite: boolean,
  stats: ImportStats,
): Promise<void> {
  const existingLecturers = lecturerCodes.size
    ? await prismaClient.lecturer.findMany({
        where: { versionId, code: { in: Array.from(lecturerCodes) } },
      })
    : [];
  const existingLecturerMap = new Map(
    existingLecturers.map((lecturer) => [lecturer.code.toLowerCase(), lecturer]),
  );

  for (const chunk of chunkArray(parsedRows, IMPORT_CHUNK_SIZE)) {
    const touchedLecturerIds = new Set<string>();
    const unavailabilitiesByLecturer = new Map<
      string,
      PreparedLecturerRow['unavailabilities']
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
              },
            })
          : await prismaClient.lecturer.create({
              data: {
                versionId,
                code: row.code,
                name: row.name,
                prodiId: row.prodiId,
              },
            });

        if (existingLecturer) {
          stats.updated += 1;
        } else {
          stats.imported += 1;
        }

        existingLecturerMap.set(row.code.toLowerCase(), lecturer);
        touchedLecturerIds.add(lecturer.id);
        unavailabilitiesByLecturer.set(lecturer.id, row.unavailabilities);
      } catch (error: unknown) {
        pushImportError(stats, row.rowNum, getErrorMessage(error), row.row);
      }
    }

    const lecturerIds = Array.from(touchedLecturerIds);
    if (lecturerIds.length === 0) {
      continue;
    }

    if (!prismaClient.lecturerUnavailability) {
      continue;
    }

    await prismaClient.lecturerUnavailability.deleteMany({
      where: { lecturerId: { in: lecturerIds } },
    });

    const unavailabilities = lecturerIds.flatMap((lecturerId) =>
      (unavailabilitiesByLecturer.get(lecturerId) || []).map((time) => ({
        lecturerId,
        day: time.day,
        startSlot: time.startSlot,
        endSlot: time.endSlot,
      })),
    );

    if (unavailabilities.length > 0) {
      await prismaClient.lecturerUnavailability.createMany({
        data: unavailabilities,
        skipDuplicates: true,
      });
    }
  }
}

export async function processLecturerImport(
  rows: ExcelRow[],
  overwrite: boolean,
  prismaClient: PrismaImportClient,
  versionId: string,
): Promise<ImportStats> {
  const stats = createEmptyStats(rows.length);
  const { parsedRows, lecturerCodes } = await parseLecturerImportRows(
    rows,
    prismaClient,
    versionId,
    stats,
  );

  await persistLecturerImportRows(
    prismaClient,
    versionId,
    parsedRows,
    lecturerCodes,
    overwrite,
    stats,
  );

  return stats;
}
