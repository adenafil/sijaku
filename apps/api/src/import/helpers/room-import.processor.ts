import { RoomType } from '@sijaku/database';

import { ImportStats } from '../dto/import.dto';
import { getFieldValue, parseRoomType } from './excel.helper';
import { getRequiredField } from './import-lookup.helper';
import {
  chunkArray,
  createEmptyStats,
  pushImportError,
  pushSkippedImport,
} from './import-stats.helper';
import type { PrismaImportClient } from '../types/course-import.types';
import type { ExcelRow } from '../types/import-internal.types';
import type { PreparedRoomRow } from '../types/room-import.types';

const IMPORT_CHUNK_SIZE = 100;

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function parseRoomImportRows(
  rows: ExcelRow[],
  stats: ImportStats,
): {
  parsedRows: PreparedRoomRow[];
  roomCodes: Set<string>;
} {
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
        type: parseRoomType(
          String(getFieldValue(row, 'type', 'Type') || ''),
        ) as RoomType,
        capacity:
          parseInt(
            String(getFieldValue(row, 'capacity', 'Capacity') || ''),
            10,
          ) || 30,
      });
    } catch (error: unknown) {
      pushImportError(stats, rowNum, getErrorMessage(error), row);
    }
  });

  return { parsedRows, roomCodes };
}

async function persistRoomImportRows(
  prismaClient: PrismaImportClient,
  parsedRows: PreparedRoomRow[],
  roomCodes: Set<string>,
  overwrite: boolean,
  stats: ImportStats,
): Promise<void> {
  const existingRooms = roomCodes.size
    ? await prismaClient.room.findMany({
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
          ? await prismaClient.room.update({
              where: { id: existingRoom.id },
              data: {
                name: row.name,
                type: row.type,
                capacity: row.capacity,
              },
            })
          : await prismaClient.room.create({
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
      } catch (error: unknown) {
        pushImportError(stats, row.rowNum, getErrorMessage(error), row.row);
      }
    }
  }
}

/**
 * Imports room rows from parsed Excel data while preserving overwrite and skip
 * semantics from the import facade.
 */
export async function processRoomImport(
  rows: ExcelRow[],
  overwrite: boolean,
  prismaClient: PrismaImportClient,
): Promise<ImportStats> {
  const stats = createEmptyStats(rows.length);
  const { parsedRows, roomCodes } = parseRoomImportRows(rows, stats);

  await persistRoomImportRows(
    prismaClient,
    parsedRows,
    roomCodes,
    overwrite,
    stats,
  );

  return stats;
}
