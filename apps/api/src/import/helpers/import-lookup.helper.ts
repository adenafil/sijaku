import { getFieldValue } from './excel.helper';
import { ExcelRow } from '../types/import-internal.types';

/**
 * Builds a case-insensitive lookup map for imported reference data such as
 * `programStudi`.
 *
 * The import processors receive free-form spreadsheet values like `IF`,
 * `if`, `Informatika`, or `informatika`. This helper creates a single lookup
 * map keyed by lowercase `name` and `code` so the same record can be resolved
 * quickly without repeatedly scanning the original array.
 *
 * @typeParam T - Record shape that must contain `id` and may expose `name`
 * and/or `code`.
 * @param records - Reference records fetched from the database.
 * @returns A map keyed by lowercase `name` and `code`, pointing to the
 * original record.
 *
 * @example
 * ```ts
 * const allProdi = await prisma.programStudi.findMany();
 * const prodiLookup = buildLookupMap(allProdi);
 *
 * const prodi = findProgramStudi(prodiLookup, 'IF');
 *
 * if (!prodi) {
 *   throw new Error('Program Studi not found: IF');
 * }
 *
 * console.log(prodi.id);
 * ```
 */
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
 * Resolves a `programStudi` record from an imported spreadsheet value.
 *
 * The lookup first tries an exact case-insensitive match against the keys
 * produced by `buildLookupMap`, so values like `IF` and `Informatika` can
 * resolve directly. If no exact key is found, it falls back to a simple
 * containment match to support existing spreadsheet values such as
 * `Prodi Informatika` or shortened labels like `Sistem`.
 *
 * @typeParam T - Record shape that must contain `id` and may expose `name`
 * and/or `code`.
 * @param lookup - Lookup map created from reference `programStudi` records.
 * @param prodiName - Raw `prodi` value from the import file.
 * @returns The matched `programStudi` record, or `null` when no match exists.
 *
 * @example
 * ```ts
 * const allProdi = await prismaClient.programStudi.findMany();
 * const prodiLookup = buildLookupMap(allProdi);
 *
 * const exactMatch = findProgramStudi(prodiLookup, 'IF');
 * const fuzzyMatch = findProgramStudi(prodiLookup, 'Prodi Informatika');
 *
 * if (!exactMatch || !fuzzyMatch) {
 *   throw new Error('Program Studi not found');
 * }
 *
 * console.log(exactMatch.id);
 * console.log(fuzzyMatch.name);
 * ```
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

/**
 * Reads a required value from an imported Excel row using one or more header
 * aliases.
 *
 * The import processors accept spreadsheets with inconsistent column casing or
 * naming, such as `code` and `Code`, or `kodeMatakuliah` and
 * `Kode_Matakuliah`. This helper delegates the alias lookup to
 * `getFieldValue`, then throws a custom error when none of the provided fields
 * contains a value.
 *
 * @param row - Raw Excel row being parsed.
 * @param message - Error message thrown when the field is missing.
 * @param fieldNames - Accepted header aliases checked in order.
 * @returns The first matching non-empty field value.
 *
 * @example
 * ```ts
 * const row = { Code: 'MK001' };
 *
 * const codeValue = getRequiredField(
 *   row,
 *   'code is required',
 *   'code',
 *   'Code',
 * );
 *
 * console.log(codeValue); // 'MK001'
 * ```
 */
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
