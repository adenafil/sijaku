import { DayOfWeek } from '@sijaku/database';
import {
  buildTimetablePdfEntries,
  buildTimetablePdfFilename,
  groupTimetablePdfClasses,
  splitClassNames,
} from './optimization-export.helper';

describe('optimization export helper', () => {
  const scheduleEntries = [
    {
      id: 'schedule-1',
      day: DayOfWeek.WEDNESDAY,
      startSlot: 3,
      duration: 2,
      startTime: '09:10',
      endTime: '10:50',
      course: {
        code: 'MK001',
        name: 'Algoritma',
        kelas: 'IF-1A, IF-1B',
        lecturers: [
          {
            lecturer: {
              id: 'lecturer-1',
              code: 'D001',
              name: 'Dosen 1',
            },
          },
        ],
      },
      lecturer: {
        id: 'lecturer-1',
        code: 'D001',
        name: 'Dosen 1',
      },
      room: { code: 'R1' },
    },
  ];

  it('splits comma-separated class names consistently', () => {
    expect(splitClassNames('IF-1A, IF-1B,, IF-1C ')).toEqual([
      'IF-1A',
      'IF-1B',
      'IF-1C',
    ]);
  });

  it('groups timetable PDF entries by class', () => {
    const entries = buildTimetablePdfEntries(scheduleEntries, 'class');

    expect(Array.from(entries.keys())).toEqual(['IF-1A', 'IF-1B']);
    expect(entries.get('IF-1A')?.[0]).toMatchObject({
      className: 'IF-1A',
      classCodes: ['IF-1A', 'IF-1B'],
      courseCode: 'MK001',
      roomCode: 'R1',
      lecturerCodes: ['D001'],
      day: 'Wednesday',
    });
  });

  it('groups timetable PDF entries by lecturer', () => {
    const pages = groupTimetablePdfClasses(
      buildTimetablePdfEntries(scheduleEntries, 'lecturer'),
      'lecturer',
    );

    expect(pages).toHaveLength(1);
    expect(pages[0].className).toBe('Teacher Dosen 1');
  });

  it('builds stable filename patterns', () => {
    expect(
      buildTimetablePdfFilename({
        optimizationId: 'opt-1',
        variant: 'plain',
        basis: 'lecturer',
        generatedAt: new Date('2026-04-26T00:00:00Z'),
      }),
    ).toBe('timetable-opt-1-2026-04-26-lecturer-plain.pdf');

    expect(
      buildTimetablePdfFilename({
        optimizationId: 'opt-1',
        variant: 'color',
        basis: 'summary',
        generatedAt: new Date('2026-04-26T00:00:00Z'),
      }),
    ).toBe('timetable-opt-1-2026-04-26-summary.pdf');
  });

  it('sorts class pages using natural numeric order', () => {
    const pageMap = new Map([
      ['MG-10A', []],
      ['MG-2A', []],
      ['MG-1A', []],
    ]);

    expect(
      groupTimetablePdfClasses(pageMap, 'summary').map(
        (page) => page.className,
      ),
    ).toEqual(['MG-1A', 'MG-2A', 'MG-10A']);
  });
});
