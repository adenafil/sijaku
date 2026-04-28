import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DayOfWeek } from '@sijaku/database';

import {
  ValidateScheduleChangeDataDto,
  ValidateScheduleWithWorkerDto,
} from '../dto/schedule.dto';
import {
  calculateEndTimeWithBreaks,
  slotToTime,
} from '../../common/schedule-time';

type ScheduleValidationEntry = {
  id: string;
  courseId: string;
  lecturerId: string;
  roomId: string;
  day: DayOfWeek;
  startSlot: number;
  duration: number;
  startTime?: string | null;
  endTime?: string | null;
};

export function pickScheduleChangeData(data: ValidateScheduleChangeDataDto) {
  const patch: Partial<{
    courseId: string;
    lecturerId: string;
    roomId: string;
    day: DayOfWeek;
    startSlot: number;
    duration: number;
  }> = {};

  if (data.courseId !== undefined) patch.courseId = data.courseId;
  if (data.lecturerId !== undefined) patch.lecturerId = data.lecturerId;
  if (data.roomId !== undefined) patch.roomId = data.roomId;
  if (data.day !== undefined) patch.day = data.day;
  if (data.startSlot !== undefined) patch.startSlot = data.startSlot;
  if (data.duration !== undefined) patch.duration = data.duration;

  return patch;
}

export function assertCreateScheduleChangeData(
  data: ValidateScheduleChangeDataDto | undefined,
): asserts data is Required<
  Pick<
    ValidateScheduleChangeDataDto,
    'courseId' | 'lecturerId' | 'roomId' | 'day' | 'startSlot' | 'duration'
  >
> &
  ValidateScheduleChangeDataDto {
  if (!data) {
    throw new BadRequestException('data is required for create action');
  }

  const requiredFields: Array<keyof ValidateScheduleChangeDataDto> = [
    'courseId',
    'lecturerId',
    'roomId',
    'day',
    'startSlot',
    'duration',
  ];
  for (const field of requiredFields) {
    if (data[field] === undefined || data[field] === null) {
      throw new BadRequestException(`${field} is required for create action`);
    }
  }
}

/**
 * Applies draft schedule changes to an in-memory schedule set so worker
 * validation can compare simulated state without mutating persisted rows.
 */
export function applyScheduleValidationChanges(
  baselineEntries: ScheduleValidationEntry[],
  changes: ValidateScheduleWithWorkerDto['changes'],
): ScheduleValidationEntry[] {
  const simulated = new Map(
    baselineEntries.map((entry) => [entry.id, { ...entry }]),
  );

  let createCounter = 0;
  for (const change of changes) {
    if (change.action === 'delete') {
      if (!change.scheduleId) {
        throw new BadRequestException('scheduleId is required for delete action');
      }
      if (!simulated.delete(change.scheduleId)) {
        throw new NotFoundException(
          `Schedule entry ${change.scheduleId} not found in optimization scope`,
        );
      }
      continue;
    }

    if (change.action === 'update') {
      if (!change.scheduleId || !change.data) {
        throw new BadRequestException(
          'scheduleId and data are required for update action',
        );
      }
      const existing = simulated.get(change.scheduleId);
      if (!existing) {
        throw new NotFoundException(
          `Schedule entry ${change.scheduleId} not found in optimization scope`,
        );
      }
      const patch = pickScheduleChangeData(change.data);
      const nextStartSlot = patch.startSlot ?? existing.startSlot;
      const nextDuration = patch.duration ?? existing.duration;

      simulated.set(change.scheduleId, {
        ...existing,
        ...patch,
        ...(change.data.startSlot !== undefined ||
        change.data.duration !== undefined
          ? {
              startTime: slotToTime(nextStartSlot),
              endTime: calculateEndTimeWithBreaks(
                slotToTime(nextStartSlot),
                nextDuration,
              ),
            }
          : {}),
      });
      continue;
    }

    assertCreateScheduleChangeData(change.data);

    const syntheticId = `draft-create-${createCounter++}`;
    simulated.set(syntheticId, {
      id: syntheticId,
      courseId: change.data.courseId,
      lecturerId: change.data.lecturerId,
      roomId: change.data.roomId,
      day: change.data.day,
      startSlot: change.data.startSlot,
      duration: change.data.duration,
      startTime: slotToTime(change.data.startSlot),
      endTime: calculateEndTimeWithBreaks(
        slotToTime(change.data.startSlot),
        change.data.duration,
      ),
    });
  }

  return Array.from(simulated.values());
}
