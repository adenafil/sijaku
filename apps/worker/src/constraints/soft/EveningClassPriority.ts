/**
 * SC: Prefer evening classes to avoid the latest slots when an earlier
 * same-day placement is still feasible.
 */

import type { Constraint } from 'timetable-sa';
import type { Room, ScheduleEntry, TimetableState, TimeSlot } from '../../types/index.js';
import {
  TIME_SLOTS_PAGI,
  TIME_SLOTS_SORE,
  buildAllIndexes,
  buildProdiDayKeys,
  calculateEndTime,
  hasConflictInSortedRanges,
  isMagisterManagementRestrictedClass,
  isStartingDuringPrayerTime,
  isValidFridayStartTime,
  isValidSchedulePolicyTimeSlot,
  partitionRoomsByWhitelist,
  timeToMinutes,
  wouldViolateMagisterManagementSequence,
} from '../../utils/index.js';

type FeasibleEarlierOption = {
  startTime: string;
  room: string;
};

type EvaluationContext = {
  slotByDayStart: Map<string, TimeSlot>;
  lecturerDayPeriods: Map<string, number>;
  indexes: ReturnType<typeof buildAllIndexes>;
};

const SAFE_START_TIMES = ['15:30', '16:20', '17:10', '18:30'] as const;
const SAFE_START_TIME_SET = new Set<string>(SAFE_START_TIMES);
const LATE_START_TIME_SET = new Set(['19:20', '20:10']);
const GLOBAL_MAX_DAILY_PERIODS = 9;

export class EveningClassPriority implements Constraint<TimetableState> {
  name = 'Evening Class Priority';
  type = 'soft' as const;
  weight: number;

  constructor(weight: number = 100) {
    this.weight = weight;
  }

  evaluate(state: TimetableState): number {
    const eveningEntries = state.schedule.filter((entry) => entry.classType === 'sore');

    if (eveningEntries.length === 0) {
      return 1;
    }

    const context = this.buildEvaluationContext(state);
    const totalScore = eveningEntries.reduce((score, entry) => {
      return score + (this.getFeasibleEarlierOption(state, context, entry) ? 0 : 1);
    }, 0);

    return totalScore / eveningEntries.length;
  }

  describe(): string {
    return 'Prefer evening classes to start earlier on the same day before using the latest slots';
  }

  getViolations(state: TimetableState): string[] {
    const context = this.buildEvaluationContext(state);
    const violations: string[] = [];

    for (const entry of state.schedule) {
      if (entry.classType !== 'sore') continue;

      const feasibleEarlierOption = this.getFeasibleEarlierOption(state, context, entry);
      if (!feasibleEarlierOption) continue;

      violations.push(
        `Evening class ${entry.classId} starts late at ${entry.timeSlot.startTime} on ${entry.timeSlot.day} even though an earlier feasible start exists at ${feasibleEarlierOption.startTime} in room ${feasibleEarlierOption.room}`
      );
    }

    return violations;
  }

  private buildEvaluationContext(state: TimetableState): EvaluationContext {
    const slotByDayStart = new Map(
      [...TIME_SLOTS_PAGI, ...TIME_SLOTS_SORE].map((slot) => [`${slot.day}::${slot.startTime}`, slot]),
    );
    const lecturerDayPeriods = new Map<string, number>();

    for (const other of state.schedule) {
      for (const lecturerCode of other.lecturers) {
        const key = `${lecturerCode}_${other.timeSlot.day}`;
        lecturerDayPeriods.set(key, (lecturerDayPeriods.get(key) ?? 0) + other.sks);
      }
    }

    return {
      slotByDayStart,
      lecturerDayPeriods,
      indexes: buildAllIndexes(state.schedule),
    };
  }

  private getFeasibleEarlierOption(
    state: TimetableState,
    context: EvaluationContext,
    entry: ScheduleEntry,
  ): FeasibleEarlierOption | null {
    if (entry.classType !== 'sore') {
      return null;
    }

    if (!LATE_START_TIME_SET.has(entry.timeSlot.startTime)) {
      return null;
    }

    const currentStartMinutes = timeToMinutes(entry.timeSlot.startTime);

    for (const startTime of SAFE_START_TIMES) {
      if (timeToMinutes(startTime) >= currentStartMinutes) {
        continue;
      }

      const earlierOption = this.findFeasibleRoomForEarlierStart(
        state,
        context,
        entry,
        entry.timeSlot.day,
        startTime,
      );

      if (earlierOption) {
        return earlierOption;
      }
    }

    return null;
  }

  private findFeasibleRoomForEarlierStart(
    state: TimetableState,
    context: EvaluationContext,
    entry: ScheduleEntry,
    day: string,
    startTime: string,
  ): FeasibleEarlierOption | null {
    if (!SAFE_START_TIME_SET.has(startTime)) {
      return null;
    }

    if (!isValidSchedulePolicyTimeSlot(entry.prodi, entry.classType, day, startTime)) {
      return null;
    }

    if (isStartingDuringPrayerTime(startTime, day)) {
      return null;
    }

    if (day === 'Friday' && !isValidFridayStartTime(startTime)) {
      return null;
    }

    const slot = context.slotByDayStart.get(`${day}::${startTime}`);
    if (!slot) {
      return null;
    }

    const calc = calculateEndTime(startTime, entry.sks, day);
    const candidateStart = timeToMinutes(startTime);
    const candidateEnd = timeToMinutes(calc.endTime);

    if (day === 'Friday' && candidateStart < 13 * 60 + 10 && candidateEnd >= 11 * 60 + 40) {
      return null;
    }

    if (this.wouldCauseLecturerConflict(context, entry, day, candidateStart, candidateEnd)) {
      return null;
    }

    if (this.wouldCauseProdiConflict(context, entry, day, candidateStart, candidateEnd)) {
      return null;
    }

    if (this.wouldExceedMaxDailyPeriods(context, entry, day)) {
      return null;
    }

    const candidateTimeSlot: TimeSlot = {
      period: slot.period,
      day,
      startTime,
      endTime: calc.endTime,
    };

    if (
      isMagisterManagementRestrictedClass(entry.prodi)
      && wouldViolateMagisterManagementSequence(state.schedule, {
        ...entry,
        timeSlot: candidateTimeSlot,
      })
    ) {
      return null;
    }

    const roomsByWhitelist = partitionRoomsByWhitelist(
      entry,
      state.rooms,
      (room) => room.Code,
    );
    const candidatePools = [roomsByWhitelist.preferred, roomsByWhitelist.fallback];

    for (const pool of candidatePools) {
      for (const room of pool) {
        if (!this.isRoomFeasible(context, entry, room, day, candidateStart, candidateEnd)) {
          continue;
        }

        return {
          startTime,
          room: room.Code,
        };
      }

      if (pool.length > 0) {
        break;
      }
    }

    return null;
  }

  private wouldCauseLecturerConflict(
    context: EvaluationContext,
    entry: ScheduleEntry,
    day: string,
    candidateStart: number,
    candidateEnd: number,
  ): boolean {
    return entry.lecturers.some((lecturerCode) => {
      return hasConflictInSortedRanges(
        context.indexes.lecturerDay.get(`${lecturerCode}_${day}`),
        candidateStart,
        candidateEnd,
        entry.classId,
      );
    });
  }

  private wouldCauseProdiConflict(
    context: EvaluationContext,
    entry: ScheduleEntry,
    day: string,
    candidateStart: number,
    candidateEnd: number,
  ): boolean {
    return buildProdiDayKeys(entry.prodi, day).some((key) => {
      return hasConflictInSortedRanges(
        context.indexes.prodiDay.get(key),
        candidateStart,
        candidateEnd,
        entry.classId,
      );
    });
  }

  private wouldExceedMaxDailyPeriods(
    context: EvaluationContext,
    entry: ScheduleEntry,
    day: string,
  ): boolean {
    return entry.lecturers.some((lecturerCode) => {
      const key = `${lecturerCode}_${day}`;
      const currentPeriods = context.lecturerDayPeriods.get(key) ?? 0;
      const currentEntryPeriods = entry.timeSlot.day === day ? entry.sks : 0;
      const nextPeriods = currentPeriods - currentEntryPeriods + entry.sks;
      return nextPeriods > GLOBAL_MAX_DAILY_PERIODS;
    });
  }

  private isRoomFeasible(
    context: EvaluationContext,
    entry: ScheduleEntry,
    room: Room,
    day: string,
    candidateStart: number,
    candidateEnd: number,
  ): boolean {
    if (room.Capacity < entry.participants) {
      return false;
    }

    if (entry.needsLab && !room.Type.toLowerCase().includes('lab')) {
      return false;
    }

    return !hasConflictInSortedRanges(
      context.indexes.roomDay.get(`${room.Code}_${day}`),
      candidateStart,
      candidateEnd,
      entry.classId,
    );
  }
}
