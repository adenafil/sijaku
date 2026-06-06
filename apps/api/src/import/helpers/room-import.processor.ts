import { RoomType } from '@sijaku/database';

import { ImportStats } from '../dto/import.dto';
import { getFieldValue, parseRoomLocation, parseRoomType } from './excel.helper';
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

/**
 * The chunk size for batch processing room imports. Adjust this value based on the expected import file size and database performance characteristics.
 * A smaller chunk size may reduce memory usage and transaction contention, while a larger chunk size may improve throughput for large imports. Testing with typical import files is recommended to find the optimal value.
 * Gracias🏵️
 */
const IMPORT_CHUNK_SIZE = 100;

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Parses raw room import rows into normalized room payloads for the persistence
 * phase.
 *
 * The parser reads required room fields such as `code`/`Code` and `name`/`Name`,
 * normalizes the room code for later overwrite/existence lookup, and converts
 * optional fields like `type` and `capacity` into the internal room import
 * shape. When a row is invalid, the failure is recorded in `stats` and parsing
 * continues with the remaining rows.
 *
 * @param rows - Raw Excel rows from the room import file.
 * @param stats - Mutable import statistics accumulator used for row-level
 * error reporting.
 * @returns Parsed room rows plus the lowercase room codes collected for the
 * database lookup stage.
 *
 * @example
 * ```ts
 * const stats = createEmptyStats(rows.length);
 * const { parsedRows, roomCodes } = parseRoomImportRows(
 *   [
 *     {
 *       Code: 'LAB-1',
 *       Name: 'Laboratorium 1',
 *       Type: 'LAB',
 *       Capacity: '40',
 *     },
 *   ],
 *   stats,
 * );
 *
 * console.log(parsedRows[0]);
 * // {
 * //   row: { Code: 'LAB-1', Name: 'Laboratorium 1', Type: 'LAB', Capacity: '40' },
 * //   rowNum: 2,
 * //   code: 'LAB-1',
 * //   name: 'Laboratorium 1',
 * //   type: 'LAB',
 * //   capacity: 40,
 * // }
 *
 * console.log(roomCodes.has('lab-1')); // true
 * ```
 */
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
        location: parseRoomLocation(
          String(getRequiredField(row, 'location is required', 'location', 'Location')),
        ),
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

/**
 * Persists parsed room import rows by creating new rooms or updating existing
 * ones, depending on the `overwrite` flag.
 *
 * The function first loads existing rooms for the collected `roomCodes`, then
 * processes `parsedRows` in batches using `chunkArray`. For each row, it:
 * - skips the row when the room already exists and overwrite mode is disabled
 * - updates the existing room when overwrite mode is enabled
 * - creates a new room when no existing room is found
 *
 * Import statistics are mutated in place:
 * - `stats.imported` increases for newly created rooms
 * - `stats.updated` increases for overwritten rooms
 * - `stats.skipped` and `stats.errors` are updated for skipped rows
 * - `stats.failed` and `stats.errors` are updated when persistence throws
 *
 * @param prismaClient - Prisma client used to query and persist room records.
 * @param parsedRows - Normalized room rows produced by `parseRoomImportRows`.
 * @param roomCodes - Lowercase room codes collected for existing-room lookup.
 * @param overwrite - Whether existing rooms should be updated instead of skipped.
 * @param stats - Mutable import statistics accumulator.
 * @returns A promise that resolves when all room rows have been processed.
 *
 * @example
 * ```ts
 * const stats = createEmptyStats(rows.length);
 * const { parsedRows, roomCodes } = parseRoomImportRows(rows, stats);
 *
 * await persistRoomImportRows(
 *   prismaClient,
 *   parsedRows,
 *   roomCodes,
 *   false,
 *   stats,
 * );
 *
 * console.log(stats.imported);
 * console.log(stats.updated);
 * console.log(stats.skipped);
 * ```
 */
async function persistRoomImportRows(
  prismaClient: PrismaImportClient,
  versionId: string,
  parsedRows: PreparedRoomRow[],
  roomCodes: Set<string>,
  overwrite: boolean,
  stats: ImportStats,
): Promise<void> {
  const existingRooms = roomCodes.size
    ? await prismaClient.room.findMany({
        where: { versionId, code: { in: Array.from(roomCodes) } },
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
                location: row.location,
                type: row.type,
                capacity: row.capacity,
              },
            })
          : await prismaClient.room.create({
              data: {
                versionId,
                code: row.code,
                name: row.name,
                location: row.location,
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
 * Processes a room import file from raw Excel rows into persisted room records.
 *
 * This function is the room-import facade used by the import service. It
 * orchestrates the full flow by:
 * - creating the initial `ImportStats` object
 * - parsing raw Excel rows into normalized room payloads
 * - persisting those rows with create, update, skip, and error handling
 *
 * The returned `stats` object summarizes the import result, including imported,
 * updated, skipped, and failed row counts plus row-level diagnostics.
 *
 * @param rows - Raw room rows read from the import spreadsheet.
 * @param overwrite - Whether existing rooms should be updated instead of skipped.
 * @param prismaClient - Prisma client used for room persistence.
 * @returns Import statistics describing the final outcome of the room import.
 *
 * @example
 * ```ts
 * const stats = await processRoomImport(
 *   [
 *     {
 *       Code: 'LAB-1',
 *       Name: 'Laboratorium 1',
 *       Type: 'LAB',
 *       Capacity: '40',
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
export async function processRoomImport(
  rows: ExcelRow[],
  overwrite: boolean,
  prismaClient: PrismaImportClient,
  versionId: string,
): Promise<ImportStats> {
  const stats = createEmptyStats(rows.length);
  const { parsedRows, roomCodes } = parseRoomImportRows(rows, stats);

  await persistRoomImportRows(
    prismaClient,
    versionId,
    parsedRows,
    roomCodes,
    overwrite,
    stats,
  );

  return stats;
}
