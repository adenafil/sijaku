export const SLOT_TIME_RANGES = [
  { start: '07:30', end: '08:20' },
  { start: '08:20', end: '09:10' },
  { start: '09:10', end: '10:00' },
  { start: '10:00', end: '10:50' },
  { start: '10:50', end: '11:40' },
  { start: '11:40', end: '12:30' },
  { start: '12:30', end: '13:20' },
  { start: '13:20', end: '14:10' },
  { start: '14:10', end: '15:00' },
  { start: '15:00', end: '15:30' },
  { start: '15:30', end: '16:20' },
  { start: '16:20', end: '17:10' },
  { start: '17:10', end: '18:00' },
  { start: '18:00', end: '18:30' },
  { start: '18:30', end: '19:20' },
  { start: '19:20', end: '20:10' },
  { start: '20:10', end: '21:00' },
] as const;

export const BREAK_WINDOWS = [
  { start: '11:40', end: '12:30' },
  { start: '15:00', end: '15:30' },
  { start: '18:00', end: '18:30' },
] as const;

export function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(totalMinutes: number): string {
  const normalized = Math.max(0, totalMinutes);
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

/**
 * Converts a teaching period number to its configured start time.
 * Out-of-range legacy slot values keep the historical 50-minute fallback.
 */
export function slotToTime(slot: number): string {
  const slotRange = SLOT_TIME_RANGES[slot - 1];
  if (slotRange) {
    return slotRange.start;
  }

  const firstSlotMinutes = 7 * 60 + 30;
  return minutesToTime(firstSlotMinutes + (slot - 1) * 50);
}

/**
 * Converts a teaching period number to its configured end time.
 * Out-of-range legacy slot values end 50 minutes after their fallback start.
 */
export function slotToEndTime(slot: number): string {
  const slotRange = SLOT_TIME_RANGES[slot - 1];
  if (slotRange) {
    return slotRange.end;
  }

  return addTime(slotToTime(slot), 50);
}

export function addTime(startTime: string, durationMinutes: number): string {
  const [hours, minutes] = startTime.split(':').map(Number);
  const totalMinutes = hours * 60 + minutes + durationMinutes;

  return minutesToTime(totalMinutes);
}

/**
 * Calculates the end time for effective teaching duration, skipping configured
 * break windows so SKS duration reflects class time rather than wall-clock time.
 */
export function calculateEndTimeWithBreaks(
  startTime: string,
  duration: number,
): string {
  let remainingTeachingMinutes = duration * 50;
  let currentMinutes = timeToMinutes(startTime);

  while (remainingTeachingMinutes > 0) {
    const activeBreak = BREAK_WINDOWS.find(
      (window) =>
        currentMinutes >= timeToMinutes(window.start) &&
        currentMinutes < timeToMinutes(window.end),
    );

    if (activeBreak) {
      currentMinutes = timeToMinutes(activeBreak.end);
      continue;
    }

    const nextBreakStart = BREAK_WINDOWS.map((window) =>
      timeToMinutes(window.start),
    ).find((start) => start > currentMinutes);

    const availableWindow = nextBreakStart
      ? nextBreakStart - currentMinutes
      : remainingTeachingMinutes;

    const taughtNow = Math.min(remainingTeachingMinutes, availableWindow);
    currentMinutes += taughtNow;
    remainingTeachingMinutes -= taughtNow;
  }

  return minutesToTime(currentMinutes);
}

/**
 * Detects whether a class time range intersects any configured break window.
 */
export function hasBreakOverlap(startTime: string, endTime: string): boolean {
  return BREAK_WINDOWS.some(
    (window) => startTime < window.end && endTime > window.start,
  );
}

export function dayToReadable(day: string): string {
  const dayMap: Record<string, string> = {
    MONDAY: 'Senin',
    TUESDAY: 'Selasa',
    WEDNESDAY: 'Rabu',
    THURSDAY: 'Kamis',
    FRIDAY: 'Jumat',
    SATURDAY: 'Sabtu',
    SUNDAY: 'Minggu',
  };

  return dayMap[day] || day;
}

export function dayToEnglish(day: string): string {
  const dayMap: Record<string, string> = {
    MONDAY: 'Monday',
    TUESDAY: 'Tuesday',
    WEDNESDAY: 'Wednesday',
    THURSDAY: 'Thursday',
    FRIDAY: 'Friday',
    SATURDAY: 'Saturday',
    SUNDAY: 'Sunday',
  };

  return dayMap[day] || day;
}
