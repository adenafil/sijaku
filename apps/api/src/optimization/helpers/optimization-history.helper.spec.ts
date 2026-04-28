import { DayOfWeek } from '@sijaku/database';

import {
  formatDuration,
  mapOptimizationHistory,
  mapOptimizationOperatorStats,
  mapOptimizationScheduleEntries,
  mapOptimizationViolations,
} from './optimization-history.helper';

describe('optimization history helper', () => {
  it('maps history with cost and tabu fallbacks', () => {
    expect(
      mapOptimizationHistory([
        {
          iteration: 1,
          cost: '100',
          tabuListSize: 7,
        },
        {
          iteration: 2,
          cost: '90',
          bestCost: '80',
          tabuSize: 5,
        },
      ]),
    ).toMatchObject([
      { iteration: 1, currentCost: 100, bestCost: 100, tabuListSize: 7 },
      { iteration: 2, currentCost: 90, bestCost: 80, tabuListSize: 5 },
    ]);
  });

  it('groups violations and maps operator stats', () => {
    expect(
      mapOptimizationViolations([
        {
          constraintType: 'hard',
          constraintName: 'room',
          description: 'Room conflict',
          penalty: '10',
        },
        {
          constraintType: 'soft',
          constraintName: 'preference',
          description: 'Preference miss',
          penalty: '2',
        },
      ]),
    ).toEqual({
      hard: [
        { constraintName: 'room', description: 'Room conflict', penalty: 10 },
      ],
      soft: [
        {
          constraintName: 'preference',
          description: 'Preference miss',
          penalty: 2,
        },
      ],
    });

    expect(
      mapOptimizationOperatorStats([
        {
          operatorName: 'swap',
          attempts: 10,
          improvements: 2,
          accepted: 4,
          successRate: '0.2',
        },
      ]),
    ).toEqual([
      {
        operatorName: 'swap',
        attempts: 10,
        improvements: 2,
        accepted: 4,
        successRate: 0.2,
      },
    ]);
  });

  it('keeps stored time strings and computes fallbacks when absent', () => {
    const mapped = mapOptimizationScheduleEntries([
      {
        id: 'entry-1',
        day: DayOfWeek.MONDAY,
        startSlot: 1,
        duration: 2,
        startTime: '07:31',
        endTime: '09:11',
        isOptimized: true,
        isManualEdit: false,
        course: {
          id: 'course-1',
          code: 'MK001',
          name: 'Algoritma',
          kelas: 'IF-1A',
          lecturers: [
            { lecturer: { id: 'lecturer-1', code: 'D001', name: 'Dosen 1' } },
          ],
        },
      },
      {
        id: 'entry-2',
        day: DayOfWeek.TUESDAY,
        startSlot: 1,
        duration: 1,
        isOptimized: true,
        isManualEdit: false,
      },
    ]);

    expect(mapped[0].timeSlot).toMatchObject({
      period: 1,
      startTime: '07:31',
      endTime: '09:11',
    });
    expect(mapped[1].timeSlot).toMatchObject({
      period: 1,
      startTime: '07:30',
      endTime: '08:20',
    });
  });

  it('formats duration as HH:MM:SS', () => {
    expect(formatDuration(3_723_000)).toBe('01:02:03');
  });
});
