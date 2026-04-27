export interface TimetableColumn {
  label: string;
  time: string;
  isBreak: boolean;
  startMinutes: number;
  endMinutes: number;
}

export type DayKey =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday';

export interface DayLayout {
  key: DayKey;
  label: string;
}

export const DAY_LAYOUT: DayLayout[] = [
  { key: 'Monday', label: 'Mo' },
  { key: 'Tuesday', label: 'Tu' },
  { key: 'Wednesday', label: 'We' },
  { key: 'Thursday', label: 'Th' },
  { key: 'Friday', label: 'Fr' },
  { key: 'Saturday', label: 'Sa' },
];

const DAY_NORMALIZATION_MAP: Record<string, DayKey> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
  SATURDAY: 'Saturday',
  Monday: 'Monday',
  Tuesday: 'Tuesday',
  Wednesday: 'Wednesday',
  Thursday: 'Thursday',
  Friday: 'Friday',
  Saturday: 'Saturday',
  Senin: 'Monday',
  Selasa: 'Tuesday',
  Rabu: 'Wednesday',
  Kamis: 'Thursday',
  Jumat: 'Friday',
  Sabtu: 'Saturday',
};

const RAW_COLUMNS = [
  { label: '1', time: '07:30 - 08:20', isBreak: false },
  { label: '2', time: '08:20 - 09:10', isBreak: false },
  { label: '3', time: '09:10 - 10:00', isBreak: false },
  { label: '4', time: '10:00 - 10:50', isBreak: false },
  { label: '5', time: '10:50 - 11:40', isBreak: false },
  { label: 'Istirahat', time: '11:40 - 12:30', isBreak: true },
  { label: '6', time: '12:30 - 13:20', isBreak: false },
  { label: '7', time: '13:20 - 14:10', isBreak: false },
  { label: '8', time: '14:10 - 15:00', isBreak: false },
  { label: 'Istirahat', time: '15:00 - 15:30', isBreak: true },
  { label: '9', time: '15:30 - 16:20', isBreak: false },
  { label: '10', time: '16:20 - 17:10', isBreak: false },
  { label: '11', time: '17:10 - 18:00', isBreak: false },
  { label: 'Istirahat', time: '18:00 - 18:30', isBreak: true },
  { label: '12', time: '18:30 - 19:20', isBreak: false },
  { label: '13', time: '19:20 - 20:10', isBreak: false },
  { label: '14', time: '20:10 - 21:00', isBreak: false },
] as const;

export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export const TIME_COLUMNS: TimetableColumn[] = RAW_COLUMNS.map((column) => {
  const [startTime, endTime] = column.time
    .split('-')
    .map((part) => part.trim());
  return {
    ...column,
    startMinutes: timeToMinutes(startTime),
    endMinutes: timeToMinutes(endTime),
  };
});

/**
 * Converts supported source labels into the canonical timetable day key used
 * by the PDF layout.
 */
export function normalizeDay(day: string): DayKey | null {
  return DAY_NORMALIZATION_MAP[day] ?? null;
}

export function toSlotStartMap(timeColumns: TimetableColumn[]): Map<string, number> {
  const map = new Map<string, number>();
  timeColumns.forEach((column, index) => {
    const startTime = column.time.split('-')[0]?.trim();
    if (startTime) {
      map.set(startTime, index);
    }
  });
  return map;
}

/**
 * Groups occupied column indexes into adjacent ranges so courses split cleanly
 * around timetable break columns.
 */
export function splitContiguousIndexes(
  indexes: number[],
): Array<{ start: number; end: number }> {
  if (indexes.length === 0) return [];

  const sorted = [...indexes].sort((left, right) => left - right);
  const segments: Array<{ start: number; end: number }> = [];
  let start = sorted[0]!;
  let end = sorted[0]!;

  for (let index = 1; index < sorted.length; index++) {
    const current = sorted[index]!;
    if (current === end + 1) {
      end = current;
      continue;
    }

    segments.push({ start, end });
    start = current;
    end = current;
  }

  segments.push({ start, end });
  return segments;
}
