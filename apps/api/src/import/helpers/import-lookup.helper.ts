import { getFieldValue } from './excel.helper';
import { ExcelRow } from '../types/import-internal.types';

export function buildLookupMap<T extends { id: string; name?: string; code?: string }>(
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

/**
 * Resolves a program studi record by exact name/code first, then fuzzy
 * containment to support existing spreadsheets with abbreviated prodi labels.
 */
export function findProgramStudi<
  T extends { id: string; name?: string; code?: string },
>(lookup: Map<string, T>, prodiName: string): T | null {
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

export function getRequiredField(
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
