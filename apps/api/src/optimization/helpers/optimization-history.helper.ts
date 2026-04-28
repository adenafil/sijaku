import { DayOfWeek } from '@sijaku/database';

import {
  calculateEndTimeWithBreaks,
  dayToReadable,
  slotToTime,
} from '../../common/schedule-time';

type IterationLike = {
  iteration: number;
  cost: unknown;
  bestCost?: unknown;
  temperature?: unknown;
  hardViolations?: number | null;
  softViolations?: number | null;
  tabuHits?: number | null;
  tabuSize?: number | null;
  tabuListSize?: number | null;
  acceptedMoves?: number | null;
  rejectedMoves?: number | null;
  totalReheats?: number | null;
  stagnationCount?: number | null;
  phase?: string | null;
  improvement?: unknown;
};

type ViolationLike = {
  constraintType: string;
  constraintName: string;
  description: string | null;
  penalty: unknown;
};

type OperatorStatLike = {
  operatorName: string;
  attempts: number;
  improvements: number;
  accepted: number;
  successRate: unknown;
};

type ScheduleEntryLike = {
  id: string;
  day: DayOfWeek;
  startSlot: number;
  duration: number;
  startTime?: string | null;
  endTime?: string | null;
  isOptimized: boolean;
  isManualEdit: boolean;
  course?: {
    id: string;
    code: string;
    name: string;
    kelas: string;
    prodi?: unknown;
    lecturers?: Array<{
      lecturer: { id: string; code: string; name: string };
    }>;
  } | null;
  lecturer?: unknown;
  room?: unknown;
};

/**
 * Maps persisted iteration rows into chart points while preserving legacy
 * fallbacks for best cost and tabu list size.
 */
export function mapOptimizationHistory(iterations?: IterationLike[] | null) {
  return (
    iterations?.map((iteration) => ({
      iteration: iteration.iteration,
      currentCost: Number(iteration.cost),
      bestCost: iteration.bestCost
        ? Number(iteration.bestCost)
        : Number(iteration.cost),
      temperature: iteration.temperature
        ? Number(iteration.temperature)
        : undefined,
      hardViolations: iteration.hardViolations,
      softViolations: iteration.softViolations,
      tabuHits: iteration.tabuHits,
      tabuListSize: iteration.tabuSize || iteration.tabuListSize,
      acceptedMoves: iteration.acceptedMoves,
      rejectedMoves: iteration.rejectedMoves,
      totalReheats: iteration.totalReheats,
      stagnationCount: iteration.stagnationCount,
      phase: iteration.phase,
      improvement: iteration.improvement
        ? Number(iteration.improvement)
        : undefined,
    })) || []
  );
}

export function mapOptimizationViolations(violations?: ViolationLike[] | null) {
  return {
    hard:
      violations
        ?.filter((violation) => violation.constraintType === 'hard')
        .map((violation) => ({
          constraintName: violation.constraintName,
          description: violation.description,
          penalty: Number(violation.penalty),
        })) || [],
    soft:
      violations
        ?.filter((violation) => violation.constraintType === 'soft')
        .map((violation) => ({
          constraintName: violation.constraintName,
          description: violation.description,
          penalty: Number(violation.penalty),
        })) || [],
  };
}

export function mapOptimizationOperatorStats(
  operatorStats?: OperatorStatLike[] | null,
) {
  return (
    operatorStats?.map((stat) => ({
      operatorName: stat.operatorName,
      attempts: stat.attempts,
      improvements: stat.improvements,
      accepted: stat.accepted,
      successRate: Number(stat.successRate),
    })) || []
  );
}

/**
 * Shapes optimization schedule rows for the result detail response, including
 * computed time-slot fallbacks when stored start/end strings are absent.
 */
export function mapOptimizationScheduleEntries(
  scheduleEntries?: ScheduleEntryLike[] | null,
) {
  return (
    scheduleEntries?.map((entry) => {
      const startTime = slotToTime(entry.startSlot);
      const endTime = calculateEndTimeWithBreaks(startTime, entry.duration);

      return {
        id: entry.id,
        course: entry.course
          ? {
              id: entry.course.id,
              code: entry.course.code,
              name: entry.course.name,
              kelas: entry.course.kelas,
              prodi: entry.course.prodi,
              lecturers: entry.course.lecturers?.map((cl) => ({
                id: cl.lecturer.id,
                code: cl.lecturer.code,
                name: cl.lecturer.name,
              })),
            }
          : null,
        lecturer: entry.lecturer,
        room: entry.room,
        day: entry.day,
        startSlot: entry.startSlot,
        duration: entry.duration,
        startTime: entry.startTime,
        endTime: entry.endTime,
        isOptimized: entry.isOptimized,
        isManualEdit: entry.isManualEdit,
        timeSlot: {
          period: entry.startSlot,
          day: dayToReadable(entry.day),
          startTime: entry.startTime || startTime,
          endTime: entry.endTime || endTime,
        },
      };
    }) || []
  );
}

export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  const hh = hours.toString().padStart(2, '0');
  const mm = (minutes % 60).toString().padStart(2, '0');
  const ss = (seconds % 60).toString().padStart(2, '0');

  return `${hh}:${mm}:${ss}`;
}
