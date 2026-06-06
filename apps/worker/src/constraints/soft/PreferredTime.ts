import type { Constraint } from 'timetable-sa';
import type { TimetableState, Lecturer } from '../../types/index.js';

interface TimeRange {
  day: string;
  startMinutes: number;
  endMinutes: number;
}

const unavailabilityCache = new Map<string, TimeRange[]>();

export function clearPreferredTimeCache(): void {
  unavailabilityCache.clear();
}

export function getPreferredTimeCacheStats(): { size: number } {
  return { size: unavailabilityCache.size };
}

function parseUnavailability(unavailability: string): TimeRange[] {
  const cached = unavailabilityCache.get(unavailability);
  if (cached) return cached;

  const ranges: TimeRange[] = [];
  const dailySchedules = unavailability.toLowerCase().split(', ');

  for (const schedule of dailySchedules) {
    const parts = schedule.trim().split(' ');
    if (parts.length < 4) continue;

    const day = parts[parts.length - 1]!;
    const timeRange = parts.slice(0, 3).join(' ');
    const [startTime, , endTime] = timeRange.split(' ');
    if (!startTime || !endTime) continue;

    const [startHour, startMinute] = startTime.split('.').map(Number);
    const [endHour, endMinute] = endTime.split('.').map(Number);
    if (
      startHour === undefined ||
      startMinute === undefined ||
      endHour === undefined ||
      endMinute === undefined
    ) {
      continue;
    }

    ranges.push({
      day,
      startMinutes: startHour * 60 + startMinute,
      endMinutes: endHour * 60 + endMinute,
    });
  }

  unavailabilityCache.set(unavailability, ranges);
  return ranges;
}

export class Unavailability implements Constraint<TimetableState> {
  name = 'Lecturer Unavailability';
  type = 'soft' as const;
  weight: number;

  private cachedLecturerMap: Map<string, Lecturer> | null = null;
  private cachedLecturersLength = 0;

  constructor(weight: number = 10) {
    this.weight = weight;
  }

  private getLecturerMap(lecturers: Lecturer[]) {
    if (!this.cachedLecturerMap || this.cachedLecturersLength !== lecturers.length) {
      this.cachedLecturerMap = new Map(lecturers.map((l) => [l.Code, l]));
      this.cachedLecturersLength = lecturers.length;
    }

    return this.cachedLecturerMap;
  }

  evaluate(state: TimetableState): number {
    const lecturerMap = this.getLecturerMap(state.lecturers);
    let totalScore = 0;
    let count = 0;

    for (const entry of state.schedule) {
      const entryDay = entry.timeSlot.day.toLowerCase();
      const [entryHour, entryMinute] = entry.timeSlot.startTime.split(':').map(Number);
      const entryTimeInMinutes = entryHour! * 60 + entryMinute!;

      for (const lecturerCode of entry.lecturers) {
        const lecturer = lecturerMap.get(lecturerCode);
        const raw = lecturer?.Unavailability?.trim();
        if (!lecturer || !raw) continue;

        count++;
        const ranges = parseUnavailability(raw);
        const hitsUnavailable = ranges.some(
          (range) =>
            range.day === entryDay &&
            entryTimeInMinutes >= range.startMinutes &&
            entryTimeInMinutes < range.endMinutes,
        );

        if (!hitsUnavailable) {
          totalScore += 1;
        }
      }
    }

    return count > 0 ? totalScore / count : 1;
  }

  describe(): string {
    return "Classes scheduled during lecturer's unavailable time slots";
  }

  getViolations(state: TimetableState): string[] {
    const lecturerMap = this.getLecturerMap(state.lecturers);
    const violations: string[] = [];

    for (const entry of state.schedule) {
      const entryDay = entry.timeSlot.day.toLowerCase();
      const [entryHour, entryMinute] = entry.timeSlot.startTime.split(':').map(Number);
      const entryTimeInMinutes = entryHour! * 60 + entryMinute!;

      for (const lecturerCode of entry.lecturers) {
        const lecturer = lecturerMap.get(lecturerCode);
        const raw = lecturer?.Unavailability?.trim();
        if (!lecturer || !raw) continue;

        const ranges = parseUnavailability(raw);
        const hitsUnavailable = ranges.some(
          (range) =>
            range.day === entryDay &&
            entryTimeInMinutes >= range.startMinutes &&
            entryTimeInMinutes < range.endMinutes,
        );

        if (hitsUnavailable) {
          violations.push(
            `Lecturer ${lecturerCode} (${entry.classId}) scheduled in unavailable slot ${entry.timeSlot.day} ${entry.timeSlot.startTime}: ${raw}`,
          );
        }
      }
    }

    return violations;
  }
}
