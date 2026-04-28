import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DayOfWeek } from '@sijaku/database';

import {
  applyScheduleValidationChanges,
  assertCreateScheduleChangeData,
  pickScheduleChangeData,
} from './schedule-validation-change.helper';

describe('schedule validation change helper', () => {
  const baseline = [
    {
      id: 'schedule-1',
      courseId: 'course-1',
      lecturerId: 'lecturer-1',
      roomId: 'room-1',
      day: DayOfWeek.MONDAY,
      startSlot: 1,
      duration: 1,
      startTime: '07:30',
      endTime: '08:20',
    },
  ];

  it('requires scheduleId for delete changes', () => {
    expect(() =>
      applyScheduleValidationChanges(baseline, [{ action: 'delete' }]),
    ).toThrow(BadRequestException);
  });

  it('requires scheduleId and data for update changes', () => {
    expect(() =>
      applyScheduleValidationChanges(baseline, [
        { action: 'update', scheduleId: 'schedule-1' },
      ]),
    ).toThrow(BadRequestException);
  });

  it('throws not found when update target is missing', () => {
    expect(() =>
      applyScheduleValidationChanges(baseline, [
        {
          action: 'update',
          scheduleId: 'missing',
          data: { startSlot: 2 },
        },
      ]),
    ).toThrow(NotFoundException);
  });

  it('requires all six create fields', () => {
    expect(() => assertCreateScheduleChangeData({ courseId: 'course-1' })).toThrow(
      BadRequestException,
    );
  });

  it('recalculates start and end time when slot or duration changes', () => {
    const [updated] = applyScheduleValidationChanges(baseline, [
      {
        action: 'update',
        scheduleId: 'schedule-1',
        data: { startSlot: 2, duration: 2 },
      },
    ]);

    expect(updated).toMatchObject({
      startSlot: 2,
      duration: 2,
      startTime: '08:20',
      endTime: '10:00',
    });
  });

  it('picks only supported change data fields', () => {
    expect(
      pickScheduleChangeData({ roomId: 'room-2', startSlot: 3 }),
    ).toEqual({
      roomId: 'room-2',
      startSlot: 3,
    });
  });
});
