import { BadRequestException } from '@nestjs/common';
import * as XLSX from 'xlsx';

import {
  parseRoomLocationContract,
  parseRoomTypeContract,
} from './room-import-export.helper';
import type { ExcelCellValue, ExcelRow } from '../types/import-internal.types';

/**
 * Parses the first worksheet from an uploaded Excel file buffer into JSON rows.
 *
 * The worksheet is expected to contain at least one row of data. If the file
 * is invalid, has no worksheet, or the first worksheet is empty, this function
 * throws a `BadRequestException`.
 *
 * @param buffer Raw binary content of the uploaded Excel file.
 * @returns Parsed rows from the first worksheet as `ExcelRow[]`.
 * @throws {BadRequestException} When the Excel file is invalid, has no sheet,
 * or the first worksheet contains no data.
 */
export function parseExcelFile(buffer: Buffer): ExcelRow[] {
  try {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    if (!sheet) {
      throw new BadRequestException('Excel file is empty or invalid');
    }

    const data = XLSX.utils.sheet_to_json(sheet);

    if (!data || data.length === 0) {
      throw new BadRequestException('Excel sheet is empty');
    }

    return data as ExcelRow[];
  } catch (error) {
    if (error instanceof BadRequestException) {
      throw error;
    }
    throw new BadRequestException(
      `Failed to parse Excel file: ${error.message}`,
    );
  }
}
/**
 * This function attempts to parse a day string into a standardized format. It supports both English and Indonesian day names, and is case-insensitive. If the input
 * does not match any known day, it returns the original input in uppercase as a fallback.
 * @param day The input day string to parse, e.g. "Monday", "Senin", "tuesday", etc. but please lowercase and trim it first for better matching.
 * @returns The parsed day string in uppercase, or the original input if no match is found.
 */
export function parseDay(day: string): string {
  const dayMap: Record<string, string> = {
    monday: 'MONDAY',
    tuesday: 'TUESDAY',
    wednesday: 'WEDNESDAY',
    thursday: 'THURSDAY',
    friday: 'FRIDAY',
    saturday: 'SATURDAY',
    sunday: 'SUNDAY',
    senin: 'MONDAY',
    selasa: 'TUESDAY',
    rabu: 'WEDNESDAY',
    kamis: 'THURSDAY',
    jumat: 'FRIDAY',
    sabtu: 'SATURDAY',
    minggu: 'SUNDAY',
  };
  return dayMap[day?.toLowerCase().trim()] || day?.toUpperCase();
}

/**
 * Defines the time slots used for scheduling courses in UISI right now. Each slot has a start and end time in "HH.MM" format. The `parsePreferredTime` function uses these slots to determine which time slots correspond to the preferred time ranges specified in the Excel sheet.
 */
const SLOT_TIME_RANGES = [
  { start: '07.30', end: '08.20' },
  { start: '08.20', end: '09.10' },
  { start: '09.10', end: '10.00' },
  { start: '10.00', end: '10.50' },
  { start: '10.50', end: '11.40' },
  { start: '11.40', end: '12.30' },
  { start: '12.30', end: '13.20' },
  { start: '13.20', end: '14.10' },
  { start: '14.10', end: '15.00' },
  { start: '15.00', end: '15.30' },
  { start: '15.30', end: '16.20' },
  { start: '16.20', end: '17.00' },
  { start: '17.10', end: '18.00' },
  { start: '18.00', end: '18.30' },
  { start: '18.30', end: '19.20' },
  { start: '19.20', end: '20.10' },
  { start: '20.10', end: '21.00' },
] as const;

/**
 * Converts a time label in `HH.MM` format into total minutes since midnight.
 *
 * This helper is used internally to compare preferred time ranges against the
 * configured slot boundaries in `SLOT_TIME_RANGES`.
 *
 * @param value Time label such as `07.30` or `13.20`.
 * @returns Total number of minutes represented by the provided time label.
 * 
 * For example, `07.30` would return `450` (7 hours * 60 + 30 minutes), and `13.20` would return `800` (13 hours * 60 + 20 minutes).
 */
function timeLabelToMinutes(value: string): number {
  const [hours, minutes] = value.split('.').map(Number);
  return hours * 60 + minutes;
}

/**
 * Finds the 1-based slot number whose range contains the given start time.
 *
 * This helper is used when parsing preferred schedule input to map a start
 * time into the corresponding slot in `SLOT_TIME_RANGES`. The slot boundary is
 * inclusive for the start time and exclusive for the end time.
 *
 * @param minutes Total minutes since midnight.
 * @returns The matching 1-based slot number, or `null` when no slot contains
 * the provided start time.
 * 
 * @example If the input is `450` (which corresponds to `07.30`), this function would return `1` because the first slot starts at `07.30`. If the input is `455` (which corresponds to `07.35`), it would also return `1` because it falls within the first slot's range of `07.30` to `08.20`. If the input is `500` (which corresponds to `08.20`), it would return `2` because it falls within the second slot's range of `08.20` to `09.10` and so on. If the input is `1430` (which corresponds to `23.50`), it would return `null` because it does not fall within any of the defined slot ranges.
 */
function findSlotContainingStart(minutes: number): number | null {
  const index = SLOT_TIME_RANGES.findIndex((slot) => {
    const start = timeLabelToMinutes(slot.start);
    const end = timeLabelToMinutes(slot.end);
    return minutes >= start && minutes < end;
  });

  return index === -1 ? null : index + 1;
}

/**
 * Finds the 1-based slot number whose range contains the given end time.
 *
 * This helper is used when parsing preferred schedule input to map an end time
 * into the corresponding slot in `SLOT_TIME_RANGES`. The slot boundary is
 * exclusive for the start time and inclusive for the end time so that a range
 * ending exactly at a slot boundary is assigned to the slot that just ended.
 *
 * @param minutes Total minutes since midnight.
 * @returns The matching 1-based slot number, or `null` when no slot contains
 * the provided end time.
 *
 * @example
 * // 08.20 is the inclusive end of slot 1 (07.30 - 08.20)
 * findSlotContainingEnd(500); // 1
 *
 * @example
 * // 10.00 is the inclusive end of slot 3 (09.10 - 10.00)
 * findSlotContainingEnd(600); // 3
 */
function findSlotContainingEnd(minutes: number): number | null {
  const index = SLOT_TIME_RANGES.findIndex((slot) => {
    const start = timeLabelToMinutes(slot.start);
    const end = timeLabelToMinutes(slot.end);
    return minutes > start && minutes <= end;
  });

  return index === -1 ? null : index + 1;
}

/**
 * Parses preferred schedule text into normalized day and slot ranges.
 *
 * This helper is used by the import flow to convert Excel cell values such as
 * `07.30 - 09.10 Monday` into the internal slot-based schedule format. Multiple
 * entries can be provided in a single cell when separated by commas.
 *
 * Invalid entries, unmatched time ranges, or ranges whose start slot is after
 * the end slot are ignored instead of throwing an error.
 *
 * @param timeStr Preferred time text from the Excel file.
 * @returns An array of normalized preferred time objects containing `day`,
 * `startSlot`, and `endSlot`.
 *
 * @example
 * parsePreferredTime('07.30 - 09.10 Monday');
 * // [{ day: 'MONDAY', startSlot: 1, endSlot: 3 }]
 *
 * @example
 * parsePreferredTime('13.20 - 15.00 Selasa, 18.30 - 20.10 Friday');
 * // [
 * //   { day: 'TUESDAY', startSlot: 8, endSlot: 9 },
 * //   { day: 'FRIDAY', startSlot: 15, endSlot: 16 },
 * // ]
 */
export function parsePreferredTime(
  timeStr: string,
): Array<{ day: string; startSlot: number; endSlot: number }> {
  const times: Array<{ day: string; startSlot: number; endSlot: number }> = [];

  if (!timeStr) return times;

  const entries = timeStr.split(',');
  for (const entry of entries) {
    const match = entry
      .trim()
      .match(/(\d{2})\.(\d{2})\s*-\s*(\d{2})\.(\d{2})\s+(\w+)/i);
    if (match) {
      const [, startHour, startMin, endHour, endMin, day] = match;
      const startMinutes = parseInt(startHour) * 60 + parseInt(startMin);
      const endMinutes = parseInt(endHour) * 60 + parseInt(endMin);
      const startSlot = findSlotContainingStart(startMinutes);
      const endSlot = findSlotContainingEnd(endMinutes);

      if (!startSlot || !endSlot || startSlot > endSlot) {
        continue;
      }

      times.push({
        day: parseDay(day),
        startSlot,
        endSlot,
      });
    }
  }

  return times;
}

/**
 * Parses the room type from the import format to the internal contract format.
 * @param type from the Excel file, it's expected to be something like "theory", "lab multimedia", etc.
 * @returns The normalized room type, but if it doesn't match known types, we fallback to 'THEORY'.
 * 
 * @example
 * parseRoomType('theory') // returns 'THEORY'
 * parseRoomType('Lab Multimedia') // returns 'LAB_MULTIMEDIA'
 * parseRoomType('lab') // returns 'LAB_MULTIMEDIA'
 * parseRoomType('unknown') // returns 'THEORY' (default)
 */
export function parseRoomType(type: string): string {
  return parseRoomTypeContract(type);
}

export function parseRoomLocation(location: string): 'A' | 'B' {
  return parseRoomLocationContract(location);
}

/**
 * Parses the course type from the import format to the internal contract format.
 * @param type from the Excel file, it's expected to be something like "wajib", "pilihan", etc.
 * @returns The normalized course type, but if it doesn't match known types, we fallback to 'PILIHAN'.
 *
 * @example
 * parseCourseType('wajib') // returns 'WAJIB'
 * parseCourseType('pilihan') // returns 'PILIHAN'
 */
export function parseCourseType(type: string): string {
  const normalized = type?.toLowerCase().trim();
  return normalized === 'wajib' ? 'WAJIB' : 'PILIHAN';
}

/**
 * Parses the class type from the import format to the internal contract format.
 * @param type from the Excel file, it's expected to be something like "sore", "pagi", etc.
 * @returns The normalized class type, but if it doesn't match known types, we fallback to 'PAGI'.
 *
 * @example
 * parseClassType('sore') // returns 'SORE'
 * parseClassType('pagi') // returns 'PAGI'
 */
export function parseClassType(type: string): string {
  const normalized = type?.toLowerCase().trim();
  return normalized === 'sore' ? 'SORE' : 'PAGI';
}

/**
 * Parses the lab flag from the import format to a boolean.
 * @param value from the Excel file, it's expected to be something like "yes", "no", "1", "0", etc. but we prefer "yes"/"no".
 * @returns The normalized lab flag as a boolean.
 *
 * @example
 * parseLabFlag('yes') // returns true
 * parseLabFlag('no') // returns false
 * parseLabFlag('1') // returns true
 * parseLabFlag('0') // returns false
 */
export function parseLabFlag(value: unknown): boolean {
  if (typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'number') {
    if (value === 1) return true;
    if (value === 0) return false;
  }

  const normalized = String(value ?? '')
    .toLowerCase()
    .trim();

  if (!normalized) {
    return false;
  }

  if (['yes', 'true', '1', 'ya'].includes(normalized)) {
    return true;
  }

  if (['no', 'false', '0', 'tidak'].includes(normalized)) {
    return false;
  }

  throw new Error(
    'should_on_the_lab must use yes/no, true/false, 1/0, or ya/tidak',
  );
}

/**
 * Normalizes study program names from Excel import data into the canonical
 * names used by the application.
 *
 * This helper is used by import processors before matching or storing `prodi`
 * values, so it handles common case differences, abbreviations, typos, and
 * partial text matches from spreadsheet input.
 *
 * Resolution order:
 * 1. Return an empty string when the input is empty.
 * 2. Try an exact match against known aliases in `mappings`.
 * 3. Try a partial match when the normalized input contains a known alias.
 * 4. Fallback to title-casing the original input.
 *
 * @param name Raw study program name from the Excel file.
 * @returns The normalized study program name expected by the codebase.
 *
 * @example
 * normalizeProdiName('management');
 * // 'Manajemen'
 *
 * @example
 * normalizeProdiName('DKV');
 * // 'Desain Komunikasi Visual'
 *
 * @example
 * normalizeProdiName('Program Manajemen Rekayasa Industri');
 * // 'Manajemen Rekayasa'
 *
 * @example
 * normalizeProdiName('teknik pangan');
 * // 'Teknik Pangan'
 */
export function normalizeProdiName(name: string): string {
  if (!name) return '';

  const normalized = name.toLowerCase().trim();

  const mappings: Record<string, string> = {
    management: 'Manajemen',
    manajemen: 'Manajemen',
    'magister management': 'Magister Manajemen',
    'magister manajemen': 'Magister Manajemen',
    akuntansi: 'Akuntansi',
    akuntanasi: 'Akuntansi',
    'ekonomi syariah': 'Ekonomi Syariah',
    'manajemen rekayasa': 'Manajemen Rekayasa',
    'manajemen rekayasa industri': 'Manajemen Rekayasa',
    'manajemen rekayasa (mr)': 'Manajemen Rekayasa',
    mr: 'Manajemen Rekayasa',
    'teknik logistik': 'Teknik Logistik',
    'teknik kimia': 'Teknik Kimia',
    'teknologi industri pertanian': 'Teknologi Industri Pertanian',
    'desain komunikasi visual': 'Desain Komunikasi Visual',
    dkv: 'Desain Komunikasi Visual',
    'teknik industri': 'Teknik Industri',
    informatika: 'Informatika',
    'sistem informasi': 'Sistem Informasi',
    'teknik elektro': 'Teknik Elektro',
    'teknik mesin': 'Teknik Mesin',
    'teknik sipil': 'Teknik Sipil',
    lb: 'Luar Biasa',
  };

  if (mappings[normalized]) {
    return mappings[normalized];
  }

  for (const [key, value] of Object.entries(mappings)) {
    if (normalized.includes(key)) {
      return value;
    }
  }

  return name.replace(
    /\w\S*/g,
    (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase(),
  );
}

/**
 * Parses a comma-separated `kelas` cell value into individual class names.
 *
 * This helper is used by the course import flow to expand one Excel `kelas`
 * field into `classNames`, so a single row can represent multiple classes.
 * Each class name is trimmed, and empty items are discarded.
 *
 * @param kelasStr Raw `kelas` value from the Excel file.
 * @returns A list of normalized class names from the provided cell.
 *
 * @example
 * parseKelasToClasses('A');
 * // ['A']
 *
 * @example
 * parseKelasToClasses('A, B, C');
 * // ['A', 'B', 'C']
 *
 * @example
 * parseKelasToClasses('A, , C');
 * // ['A', 'C']
 */
export function parseKelasToClasses(kelasStr: string): string[] {
  if (!kelasStr) return [];

  return kelasStr
    .split(',')
    .map((c) => c.trim())
    .filter((c) => c.length > 0);
}

/**
 * Retrieves the first non-empty field value from an Excel row using flexible
 * header name matching.
 *
 * This helper is used throughout the import processors to tolerate header
 * variations from spreadsheet files, such as different casing and
 * camelCase/snake_case naming. It checks each candidate field name in order and
 * returns the first value that is not `undefined`, `null`, or an empty string.
 *
 * Matching strategy for each candidate field name:
 * 1. Exact key match.
 * 2. Case-insensitive key match.
 * 3. camelCase to snake_case conversion.
 * 4. snake_case to camelCase conversion.
 *
 * @param row Parsed Excel row object from `sheet_to_json`.
 * @param fieldNames Candidate field names to check in priority order.
 * @returns The first matching non-empty cell value, or `undefined` when none of
 * the candidate field names exist with a usable value.
 *
 * @example
 * getFieldValue({ SKS: 3 }, 'sks', 'Sks');
 * // 3
 *
 * @example
 * getFieldValue(
 *   { Kode_Matakuliah: 'IF101' },
 *   'kodeMatakuliah',
 *   'kode_matakuliah',
 * );
 * // 'IF101'
 *
 * @example
 * getFieldValue(
 *   { should_on_the_lab: 'yes' },
 *   'shouldOnTheLab',
 *   'Should_On_The_Lab',
 * );
 * // 'yes'
 */
export function getFieldValue(
  row: ExcelRow,
  ...fieldNames: string[]
): ExcelCellValue {
  for (const name of fieldNames) {
    // Try exact match first
    if (row[name] !== undefined && row[name] !== null && row[name] !== '') {
      return row[name];
    }

    // Try case-insensitive match
    const lowerName = name.toLowerCase();
    for (const key of Object.keys(row)) {
      if (
        key.toLowerCase() === lowerName &&
        row[key] !== undefined &&
        row[key] !== null &&
        row[key] !== ''
      ) {
        return row[key];
      }
    }

    // Try snake_case to camelCase conversion
    const snakeToCamel = name.replace(
      /[A-Z]/g,
      (letter) => `_${letter.toLowerCase()}`,
    );
    if (
      row[snakeToCamel] !== undefined &&
      row[snakeToCamel] !== null &&
      row[snakeToCamel] !== ''
    ) {
      return row[snakeToCamel];
    }

    // Try camelCase to snake_case conversion
    const camelToSnake = name.replace(/_([a-z])/g, (_, letter) =>
      letter.toUpperCase(),
    );
    if (
      row[camelToSnake] !== undefined &&
      row[camelToSnake] !== null &&
      row[camelToSnake] !== ''
    ) {
      return row[camelToSnake];
    }
  }

  return undefined;
}

/**
 * Normalizes all keys in a parsed Excel row to lowercase.
 *
 * This helper is intended to make row access more consistent when spreadsheet
 * headers use different casing, such as `SKS`, `Sks`, or `sks`. Each original
 * key is converted to its lowercase form while preserving the original cell
 * value.
 *
 * If multiple keys differ only by casing, the later entry encountered during
 * iteration will overwrite the previous one in the normalized result.
 *
 * @param row Parsed Excel row object whose keys may have inconsistent casing.
 * @returns A new `ExcelRow` object with all keys converted to lowercase.
 *
 * @example
 * normalizeRowKeys({ SKS: 3, Mata_Kuliah: 'Algoritma' });
 * // { sks: 3, mata_kuliah: 'Algoritma' }
 *
 * @example
 * normalizeRowKeys({ KodeMatakuliah: 'IF101', Prodi: 'Informatika' });
 * // { kodematakuliah: 'IF101', prodi: 'Informatika' }
 */
export function normalizeRowKeys(row: ExcelRow): ExcelRow {
  const normalized: ExcelRow = {};
  for (const [key, value] of Object.entries(row)) {
    normalized[key.toLowerCase()] = value;
  }
  return normalized;
}

/**
 * Generates an Excel `.xlsx` file buffer from an array of plain objects.
 *
 * This helper is used across the codebase to build downloadable Excel files
 * such as import templates, exported datasets, and backup files. Each object in
 * `data` becomes one worksheet row, and the generated workbook contains a
 * single sheet.
 *
 * When `headers` is provided, it is passed to `xlsx` as the worksheet header
 * order so exported columns follow the expected import/export format.
 *
 * @param data Row data to be written into the worksheet.
 * @param sheetName Name of the worksheet in the generated workbook.
 * Defaults to `Data`.
 * @param headers Optional explicit column order for the worksheet.
 * @returns A Node.js `Buffer` containing the generated `.xlsx` workbook.
 *
 * @example
 * generateExcelBuffer(
 *   [{ code: 'IF101', name: 'Algoritma', sks: 3 }],
 *   'Courses',
 * );
 * // Returns an .xlsx buffer with one sheet named 'Courses'
 *
 * @example
 * generateExcelBuffer(
 *   [{ kodeMatakuliah: 'IF101', mataKuliah: 'Algoritma', sks: 3 }],
 *   'Courses',
 *   ['kodeMatakuliah', 'mataKuliah', 'sks'],
 * );
 * // Returns an .xlsx buffer with columns ordered by the provided headers
 */
export function generateExcelBuffer(
  data: Record<string, unknown>[],
  sheetName: string = 'Data',
  headers?: string[],
): Buffer {
  const worksheet = XLSX.utils.json_to_sheet(data, headers ? { header: headers } : undefined);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}
