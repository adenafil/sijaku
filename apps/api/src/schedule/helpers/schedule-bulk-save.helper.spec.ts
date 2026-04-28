import { DayOfWeek } from '@sijaku/database';

import {
  buildBulkScheduleChangeLog,
  summarizeBulkScheduleChanges,
} from './schedule-bulk-save.helper';

describe('schedule bulk save helper', () => {
  const beforeEntries = [
    {
      id: 'schedule-1',
      day: DayOfWeek.MONDAY,
      startSlot: 1,
      duration: 1,
      roomId: 'room-1',
      course: { code: 'MK001', name: 'Algoritma', kelas: 'IF-1A' },
      room: { code: 'R101', name: 'Room 101' },
    },
  ];

  it('uses previous entry details for delete labels', () => {
    const log = buildBulkScheduleChangeLog(
      {
        optimizationId: 'opt-1',
        changes: [{ action: 'delete', scheduleId: 'schedule-1' }],
      },
      beforeEntries,
    );

    expect(log.changes[0]).toMatchObject({
      action: 'delete',
      scheduleId: 'schedule-1',
      label: 'MK001 Algoritma (IF-1A) in R101 - Room 101 on Senin 07:30-08:20',
    });
  });

  it('uses raw create data for create labels', () => {
    const log = buildBulkScheduleChangeLog(
      {
        optimizationId: 'opt-1',
        changes: [
          {
            action: 'create',
            data: {
              courseId: 'course-2',
              lecturerId: 'lecturer-2',
              roomId: 'room-2',
              day: DayOfWeek.TUESDAY,
              startSlot: 2,
              duration: 1,
            },
          },
        ],
      },
      beforeEntries,
    );

    expect(log.changes[0]).toMatchObject({
      action: 'create',
      label: 'course-2 -> room-2 TUESDAY 08:20-09:10',
    });
  });

  it('distinguishes moves from non-positional updates', () => {
    const log = buildBulkScheduleChangeLog(
      {
        optimizationId: 'opt-1',
        changes: [
          {
            action: 'update',
            scheduleId: 'schedule-1',
            data: { roomId: 'room-2' },
          },
          {
            action: 'update',
            scheduleId: 'schedule-1',
            data: { courseId: 'course-2' },
          },
        ],
      },
      beforeEntries,
    );

    expect(log.changes.map((change) => change.action)).toEqual([
      'move',
      'update',
    ]);
  });

  it('summarizes counts in stable labels', () => {
    expect(
      summarizeBulkScheduleChanges([
        { action: 'move' },
        { action: 'move' },
        { action: 'delete' },
      ]),
    ).toEqual({
      summary: { move: 2, delete: 1 },
      summaryParts: ['2 moved', '1 deleted'],
    });
  });
});
