import { BadRequestException } from '@nestjs/common';
import * as XLSX from 'xlsx';

import { parseRoomTypeContract } from './room-import-export.helper';
import type { ExcelCellValue, ExcelRow } from '../types/import-internal.types';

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

function timeLabelToMinutes(value: string): number {
  const [hours, minutes] = value.split('.').map(Number);
  return hours * 60 + minutes;
}

function findSlotContainingStart(minutes: number): number | null {
  const index = SLOT_TIME_RANGES.findIndex((slot) => {
    const start = timeLabelToMinutes(slot.start);
    const end = timeLabelToMinutes(slot.end);
    return minutes >= start && minutes < end;
  });

  return index === -1 ? null : index + 1;
}

function findSlotContainingEnd(minutes: number): number | null {
  const index = SLOT_TIME_RANGES.findIndex((slot) => {
    const start = timeLabelToMinutes(slot.start);
    const end = timeLabelToMinutes(slot.end);
    return minutes > start && minutes <= end;
  });

  return index === -1 ? null : index + 1;
}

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

export function parseRoomType(type: string): string {
  return parseRoomTypeContract(type);
}

export function parseCourseType(type: string): string {
  const normalized = type?.toLowerCase().trim();
  return normalized === 'wajib' ? 'WAJIB' : 'PILIHAN';
}

export function parseClassType(type: string): string {
  const normalized = type?.toLowerCase().trim();
  return normalized === 'sore' ? 'SORE' : 'PAGI';
}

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

export function parseKelasToClasses(kelasStr: string): string[] {
  if (!kelasStr) return [];

  return kelasStr
    .split(',')
    .map((c) => c.trim())
    .filter((c) => c.length > 0);
}

/**
 * Get field value from Excel row with case-insensitive matching
 * Handles variations like: sks, SKS, Sks, kodeMatakuliah, Kode_Matakuliah, etc.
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
 * Normalize Excel row keys to lowercase for consistent access
 */
export function normalizeRowKeys(row: ExcelRow): ExcelRow {
  const normalized: ExcelRow = {};
  for (const [key, value] of Object.entries(row)) {
    normalized[key.toLowerCase()] = value;
  }
  return normalized;
}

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
