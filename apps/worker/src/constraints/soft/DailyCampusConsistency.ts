/**
 * SC10: Prefer lecturers to stay on the same campus location throughout a day
 */

import type { Constraint } from 'timetable-sa';
import type { Room, ScheduleEntry, TimetableState } from '../../types/index.js';
import { timeToMinutes } from '../../utils/index.js';

type CampusLocation = 'A' | 'B';

type LecturerDayGroup = {
  lecturerCode: string;
  day: string;
  entries: ScheduleEntry[];
};

export class DailyCampusConsistency implements Constraint<TimetableState> {
  name = 'Daily Campus Consistency';
  type = 'soft' as const;
  weight: number;

  constructor(weight: number = 15) {
    this.weight = weight;
  }

  evaluate(state: TimetableState): number {
    const roomLocationMap = this.buildRoomLocationMap(state.rooms);
    const groups = this.groupScheduleByLecturerDay(state.schedule);

    let totalScore = 0;
    let totalComparisons = 0;

    for (const group of groups) {
      const anchoredEntries = this.getAnchoredEntries(group, roomLocationMap);
      if (anchoredEntries.length < 2) continue;

      const [{ location: anchorLocation }, ...remainingEntries] = anchoredEntries;

      for (const { location } of remainingEntries) {
        totalComparisons++;
        totalScore += location === anchorLocation ? 1 : 0;
      }
    }

    return totalComparisons === 0 ? 1 : totalScore / totalComparisons;
  }

  describe(): string {
    return 'Prefer each lecturer to stay on the same campus location after their first class of the day';
  }

  getViolations(state: TimetableState): string[] {
    const roomLocationMap = this.buildRoomLocationMap(state.rooms);
    const groups = this.groupScheduleByLecturerDay(state.schedule);
    const violations: string[] = [];

    for (const group of groups) {
      const anchoredEntries = this.getAnchoredEntries(group, roomLocationMap);
      if (anchoredEntries.length < 2) continue;

      const [anchor, ...remainingEntries] = anchoredEntries;

      for (const candidate of remainingEntries) {
        if (candidate.location === anchor.location) continue;

        violations.push(
          `Lecturer ${group.lecturerCode}: ${candidate.entry.classId} on ${group.day} uses campus ${candidate.location} after anchor class ${anchor.entry.classId} established campus ${anchor.location}`
        );
      }
    }

    return violations;
  }

  private buildRoomLocationMap(rooms: Room[]): Map<string, CampusLocation> {
    const locationMap = new Map<string, CampusLocation>();

    for (const room of rooms) {
      if (room.Location === 'A' || room.Location === 'B') {
        locationMap.set(room.Code, room.Location);
      }
    }

    return locationMap;
  }

  private groupScheduleByLecturerDay(schedule: ScheduleEntry[]): LecturerDayGroup[] {
    const groups = new Map<string, LecturerDayGroup>();

    for (const entry of schedule) {
      for (const lecturerCode of entry.lecturers) {
        const key = `${lecturerCode}::${entry.timeSlot.day}`;
        if (!groups.has(key)) {
          groups.set(key, {
            lecturerCode,
            day: entry.timeSlot.day,
            entries: [],
          });
        }

        groups.get(key)!.entries.push(entry);
      }
    }

    for (const group of groups.values()) {
      group.entries.sort(
        (a, b) =>
          timeToMinutes(a.timeSlot.startTime) - timeToMinutes(b.timeSlot.startTime),
      );
    }

    return Array.from(groups.values());
  }

  private getAnchoredEntries(
    group: LecturerDayGroup,
    roomLocationMap: Map<string, CampusLocation>,
  ): Array<{ entry: ScheduleEntry; location: CampusLocation }> {
    const anchoredEntries: Array<{ entry: ScheduleEntry; location: CampusLocation }> = [];

    for (const entry of group.entries) {
      const location = roomLocationMap.get(entry.room);
      if (!location) continue;

      anchoredEntries.push({ entry, location });
    }

    return anchoredEntries;
  }
}
