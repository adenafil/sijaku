import { beforeEach, describe, expect, test } from 'bun:test';
import { EveningClassPriority } from '../../../../constraints/soft/EveningClassPriority.js';
import { initializeTimeSlots } from '../../../../utils/index.js';
import type { Room, ScheduleEntry, TimetableState } from '../../../../types/index.js';

function createRoom(overrides: Partial<Room> = {}): Room {
  return {
    Code: 'R101',
    Name: 'Room 101',
    Type: 'theory',
    Capacity: 40,
    ...overrides,
  };
}

function createMockScheduleEntry(overrides: Partial<ScheduleEntry> = {}): ScheduleEntry {
  return {
    classId: 'CS101',
    className: 'Introduction to Programming',
    class: 'A',
    prodi: 'TI',
    lecturers: ['D001'],
    allowedRooms: ['R101'],
    room: 'R101',
    timeSlot: {
      day: 'Monday',
      startTime: '18:30',
      endTime: '20:10',
      period: 1,
    },
    sks: 2,
    needsLab: false,
    participants: 35,
    classType: 'sore',
    prayerTimeAdded: 0,
    isOverflowToLab: false,
    ...overrides,
  };
}

function createMockState(
  schedule: ScheduleEntry[],
  rooms: Room[] = [createRoom(), createRoom({ Code: 'R102', Name: 'Room 102' })],
): TimetableState {
  return {
    schedule,
    availableTimeSlots: [],
    rooms,
    lecturers: [
      {
        'Prodi Code': 'TI',
        Code: 'D001',
        Name: 'Lecturer 1',
      },
      {
        'Prodi Code': 'TI',
        Code: 'D002',
        Name: 'Lecturer 2',
      },
    ],
  };
}

describe('EveningClassPriority', () => {
  let constraint: EveningClassPriority;

  beforeEach(() => {
    initializeTimeSlots();
    constraint = new EveningClassPriority();
  });

  test('keeps stable metadata and fixed default weight', () => {
    expect(constraint.name).toBe('Evening Class Priority');
    expect(constraint.type).toBe('soft');
    expect(constraint.weight).toBe(100);
  });

  test('skips morning classes entirely', () => {
    const state = createMockState([
      createMockScheduleEntry({
        classType: 'pagi',
        timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
      }),
    ]);

    expect(constraint.evaluate(state)).toBe(1);
    expect(constraint.getViolations(state)).toEqual([]);
  });

  test.each(['15:30', '16:20', '17:10', '18:30'])(
    'does not penalize safe evening start %s',
    (startTime) => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime, endTime: '21:00', period: 1 },
        }),
      ]);

      expect(constraint.evaluate(state)).toBe(1);
      expect(constraint.getViolations(state)).toEqual([]);
    },
  );

  test('penalizes a 19:20 evening class when an earlier same-day slot and room are feasible', () => {
    const state = createMockState([
      createMockScheduleEntry({
        classId: 'CS201',
        timeSlot: { day: 'Monday', startTime: '19:20', endTime: '21:00', period: 1 },
      }),
    ]);

    expect(constraint.evaluate(state)).toBe(0);
    expect(constraint.getViolations(state)).toEqual([
      'Evening class CS201 starts late at 19:20 on Monday even though an earlier feasible start exists at 15:30 in room R101',
    ]);
  });

  test('penalizes a 20:10 evening class when an earlier same-day slot and room are feasible', () => {
    const state = createMockState([
      createMockScheduleEntry({
        classId: 'CS202',
        timeSlot: { day: 'Monday', startTime: '20:10', endTime: '21:00', period: 1 },
      }),
    ]);

    expect(constraint.evaluate(state)).toBe(0);
    expect(constraint.getViolations(state)[0]).toContain('20:10');
    expect(constraint.getViolations(state)[0]).toContain('15:30');
  });

  test('does not penalize late evening starts when every earlier safe slot on that day is infeasible', () => {
    const target = createMockScheduleEntry({
      classId: 'CS301',
      timeSlot: { day: 'Monday', startTime: '19:20', endTime: '21:00', period: 1 },
    });

    const blockers = [
      createMockScheduleEntry({
        classId: 'BLK-1530',
        lecturers: ['D001'],
        room: 'R102',
        allowedRooms: ['R102'],
        prodi: 'SI',
        timeSlot: { day: 'Monday', startTime: '15:30', endTime: '17:10', period: 1 },
      }),
      createMockScheduleEntry({
        classId: 'BLK-1620',
        lecturers: ['D001'],
        room: 'R102',
        allowedRooms: ['R102'],
        prodi: 'SI',
        timeSlot: { day: 'Monday', startTime: '16:20', endTime: '18:00', period: 2 },
      }),
      createMockScheduleEntry({
        classId: 'BLK-1710',
        lecturers: ['D001'],
        room: 'R102',
        allowedRooms: ['R102'],
        prodi: 'SI',
        timeSlot: { day: 'Monday', startTime: '17:10', endTime: '19:20', period: 3 },
      }),
      createMockScheduleEntry({
        classId: 'BLK-1830',
        lecturers: ['D001'],
        room: 'R102',
        allowedRooms: ['R102'],
        prodi: 'SI',
        timeSlot: { day: 'Monday', startTime: '18:30', endTime: '20:10', period: 4 },
      }),
    ];

    const state = createMockState([target, ...blockers]);

    expect(constraint.evaluate(state)).toBe(1);
    expect(constraint.getViolations(state)).toEqual([]);
  });

  test('searches only the same day for earlier feasible alternatives', () => {
    const target = createMockScheduleEntry({
      classId: 'CS401',
      timeSlot: { day: 'Monday', startTime: '19:20', endTime: '21:00', period: 1 },
    });

    const mondayBlockers = [
      createMockScheduleEntry({
        classId: 'MON-1530',
        lecturers: ['D001'],
        room: 'R102',
        allowedRooms: ['R102'],
        prodi: 'SI',
        timeSlot: { day: 'Monday', startTime: '15:30', endTime: '17:10', period: 1 },
      }),
      createMockScheduleEntry({
        classId: 'MON-1620',
        lecturers: ['D001'],
        room: 'R102',
        allowedRooms: ['R102'],
        prodi: 'SI',
        timeSlot: { day: 'Monday', startTime: '16:20', endTime: '18:00', period: 2 },
      }),
      createMockScheduleEntry({
        classId: 'MON-1710',
        lecturers: ['D001'],
        room: 'R102',
        allowedRooms: ['R102'],
        prodi: 'SI',
        timeSlot: { day: 'Monday', startTime: '17:10', endTime: '19:20', period: 3 },
      }),
      createMockScheduleEntry({
        classId: 'MON-1830',
        lecturers: ['D001'],
        room: 'R102',
        allowedRooms: ['R102'],
        prodi: 'SI',
        timeSlot: { day: 'Monday', startTime: '18:30', endTime: '20:10', period: 4 },
      }),
    ];

    const state = createMockState([target, ...mondayBlockers]);

    expect(constraint.evaluate(state)).toBe(1);
    expect(constraint.getViolations(state)).toEqual([]);
  });

  test('averages local scores across evening classes', () => {
    const state = createMockState([
      createMockScheduleEntry({
        classId: 'SAFE',
        timeSlot: { day: 'Monday', startTime: '18:30', endTime: '20:10', period: 1 },
      }),
      createMockScheduleEntry({
        classId: 'LATE',
        room: 'R102',
        allowedRooms: ['R102'],
        timeSlot: { day: 'Tuesday', startTime: '19:20', endTime: '21:00', period: 2 },
      }),
    ]);

    expect(constraint.evaluate(state)).toBe(0.5);
  });

  test('reports the earliest feasible earlier start and room in violation details', () => {
    const state = createMockState([
      createMockScheduleEntry({
        classId: 'CS501',
        timeSlot: { day: 'Monday', startTime: '19:20', endTime: '21:00', period: 1 },
      }),
    ]);

    expect(constraint.getViolations(state)).toEqual([
      'Evening class CS501 starts late at 19:20 on Monday even though an earlier feasible start exists at 15:30 in room R101',
    ]);
  });

  test('does not treat insufficient room capacity as a feasible earlier option', () => {
    const state = createMockState(
      [
        createMockScheduleEntry({
          classId: 'CS601',
          participants: 45,
          timeSlot: { day: 'Monday', startTime: '19:20', endTime: '21:00', period: 1 },
        }),
      ],
      [createRoom({ Capacity: 40 }), createRoom({ Code: 'R102', Name: 'Room 102', Capacity: 44 })],
    );

    expect(constraint.evaluate(state)).toBe(1);
    expect(constraint.getViolations(state)).toEqual([]);
  });
});
