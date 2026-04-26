import { ImportStats } from '../dto/import.dto';
import { ExcelRow } from '../types/import-internal.types';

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

export function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

/**
 * Records a failed import row. Failed and skipped rows share the `errors`
 * collection because the import response exposes one row-level issue list.
 */
export function pushImportError(
  stats: ImportStats,
  rowNum: number,
  message: string,
  row?: ExcelRow,
) {
  stats.failed += 1;
  stats.errors.push({ row: rowNum, message, data: row });
}

/**
 * Records a skipped import row. The row is not counted as failed, but its
 * reason is still returned in `errors` for spreadsheet-level diagnostics.
 */
export function pushSkippedImport(
  stats: ImportStats,
  rowNum: number,
  message: string,
) {
  stats.skipped += 1;
  stats.errors.push({ row: rowNum, message });
}
