import { ImportStats } from '../dto/import.dto';
import { ExcelRow } from '../types/import-internal.types';

/**
 * Creates an empty import statistics object with the specified total row count.
 * @param totalRows The total number of rows in the import file.
 * @returns An `ImportStats` object initialized with zero counts.
 */
export function createEmptyStats(totalRows: number): ImportStats {
  return {
    totalRows,
    imported: 0,
    updated: 0,
    failed: 0,
    skipped: 0,
    errors: [],
  };
}

/**
 * Splits an array into fixed-size batches for staged import processing.
 *
 * The import processors use this helper to persist parsed rows in smaller
 * chunks, such as `IMPORT_CHUNK_SIZE`, so large Excel imports can be handled
 * incrementally instead of processing every row in one pass.
 *
 * @typeParam T - Item type contained in the source array.
 * @param items - Items to split into chunks.
 * @param size - Maximum number of items per chunk.
 * @returns A new array containing sub-arrays in the original order.
 *
 * @example
 * ```ts
 * const preparedRows = [
 *   { rowNum: 2, code: 'MK001' },
 *   { rowNum: 3, code: 'MK002' },
 *   { rowNum: 4, code: 'MK003' },
 * ];
 *
 * for (const chunk of chunkArray(preparedRows, 2)) {
 *   console.log(chunk.map((row) => row.code));
 * }
 *
 * // ['MK001', 'MK002']
 * // ['MK003']
 * ```
 */
export function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

/**
 * Records a failed import row in the shared import statistics object.
 *
 * Import processors call this when parsing or persistence fails for a specific
 * row. The helper increments `stats.failed` and appends a row-level error
 * entry to `stats.errors`, including the original row payload when available,
 * because the import response exposes one combined issue list for failed and
 * skipped rows.
 *
 * @param stats - Mutable import statistics accumulator.
 * @param rowNum - Spreadsheet row number reported to the client.
 * @param message - Error message describing why the row failed.
 * @param row - Original Excel row data for diagnostics.
 * @returns Nothing. The `stats` object is updated in place.
 *
 * @example
 * ```ts
 * const stats = createEmptyStats(1);
 *
 * pushImportError(stats, 2, 'bad row', { code: 'MK001' });
 *
 * console.log(stats.failed); // 1
 * console.log(stats.errors);
 * // [{ row: 2, type: 'failed', message: 'bad row', data: { code: 'MK001' } }]
 * ```
 */
export function pushImportError(
  stats: ImportStats,
  rowNum: number,
  message: string,
  row?: ExcelRow,
) {
  stats.failed += 1;
  stats.errors.push({ row: rowNum, type: 'failed', message, data: row });
}

/**
 * Records a skipped import row in the shared import statistics object.
 *
 * Import processors call this when a row is intentionally not persisted, for
 * example because the record already exists and overwrite mode is disabled.
 * The helper increments `stats.skipped` without increasing `stats.failed`, and
 * still appends the row-level reason to `stats.errors` so the import response
 * exposes one combined diagnostics list.
 *
 * @param stats - Mutable import statistics accumulator.
 * @param rowNum - Spreadsheet row number reported to the client.
 * @param message - Reason the row was skipped.
 * @returns Nothing. The `stats` object is updated in place.
 *
 * @example
 * ```ts
 * const stats = createEmptyStats(1);
 *
 * pushSkippedImport(stats, 2, 'already exists');
 *
 * console.log(stats.skipped); // 1
 * console.log(stats.failed); // 0
 * console.log(stats.errors);
 * // [{ row: 2, type: 'skipped', message: 'already exists' }]
 * ```
 */
export function pushSkippedImport(
  stats: ImportStats,
  rowNum: number,
  message: string,
) {
  stats.skipped += 1;
  stats.errors.push({ row: rowNum, type: 'skipped', message });
}
