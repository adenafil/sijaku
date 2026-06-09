import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { SimulatedAnnealing } from 'timetable-sa';
import { NoProdiConflict } from '../../../constraints/hard/NoProdiConflict.js';
import { FixLecturerConflict } from '../../../moves/FixLecturerConflict.js';
import { FixRoomConflict } from '../../../moves/FixRoomConflict.js';
import { FixRoomCapacity } from '../../../moves/FixRoomCapacity.js';
import { FixProdiConflict } from '../../../moves/FixProdiConflict.js';
import { buildConstraints, buildMoveGenerators } from '../../../queue/solver-factory.js';
import { createMockRoom, createMockState, createMockTimeSlot } from '../../fixtures/mock-data.js';

describe('FixProdiConflict', () => {
  let randomSpy: () => number;

  beforeEach(() => {
    randomSpy = Math.random;
  });

  afterEach(() => {
    Math.random = randomSpy;
  });

  test('canApply returns true when a prodi conflict exists', () => {
    const move = new FixProdiConflict();
    const state = createMockState({
      rooms: [
        createMockRoom({ Code: 'R101' }),
        createMockRoom({ Code: 'R102' }),
      ],
      customEntries: [
        {
          classId: 'CS101',
          prodi: 'TI',
          class: 'A',
          room: 'R101',
          timeSlot: createMockTimeSlot({ day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }),
        },
        {
          classId: 'CS102',
          prodi: 'TI',
          class: 'A',
          room: 'R102',
          timeSlot: createMockTimeSlot({ day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }),
        },
      ],
    });

    expect(move.canApply(state)).toBe(true);
  });

  test('canApply returns false when no prodi conflict exists', () => {
    const move = new FixProdiConflict();
    const state = createMockState({
      rooms: [
        createMockRoom({ Code: 'R101' }),
        createMockRoom({ Code: 'R102' }),
      ],
      customEntries: [
        {
          classId: 'CS101',
          prodi: 'TI',
          class: 'A',
          room: 'R101',
          timeSlot: createMockTimeSlot({ day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }),
        },
        {
          classId: 'CS102',
          prodi: 'SI',
          class: 'A',
          room: 'R102',
          timeSlot: createMockTimeSlot({ day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }),
        },
      ],
    });

    expect(move.canApply(state)).toBe(false);
  });

  test('generate moves one conflicting class to a valid slot-room combination', () => {
    Math.random = () => 0;

    const move = new FixProdiConflict();
    const constraint = new NoProdiConflict();
    const state = createMockState({
      rooms: [
        createMockRoom({ Code: 'R101', Type: 'Lecture Hall', Capacity: 40 }),
        createMockRoom({ Code: 'R102', Type: 'Lab Multimedia', Capacity: 40 }),
      ],
      customEntries: [
        {
          classId: 'CS101',
          prodi: 'TI',
          class: 'A',
          room: 'R101',
          allowedRooms: ['R101'],
          sks: 2,
          participants: 35,
          timeSlot: createMockTimeSlot({ day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }),
        },
        {
          classId: 'CS102',
          prodi: 'TI',
          class: 'A',
          room: 'R102',
          allowedRooms: ['R101'],
          sks: 2,
          participants: 35,
          timeSlot: createMockTimeSlot({ day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }),
        },
      ],
    });

    expect(constraint.evaluate(state)).toBeLessThan(1);

    move.generate(state, 1000);

    const movedEntry = state.schedule.find((entry) => entry.classId === 'CS101');

    expect(movedEntry?.timeSlot.startTime).not.toBe('08:00');
    expect(movedEntry?.room).toBe('R101');
    expect(movedEntry?.usedRoomWhitelistFallback).toBe(false);
    expect(movedEntry?.hasRoomCapacityOverflow).toBe(false);
    expect(movedEntry?.isOverflowToLab).toBe(false);
    expect(constraint.evaluate(state)).toBe(1);
  });

  test('generate returns the state unchanged when no valid repair combination exists', () => {
    Math.random = () => 0;

    const move = new FixProdiConflict();
    const state = createMockState({
      rooms: [],
      customEntries: [
        {
          classId: 'CS101',
          prodi: 'TI',
          class: 'A',
          room: 'R101',
          timeSlot: createMockTimeSlot({ day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }),
        },
        {
          classId: 'CS102',
          prodi: 'TI',
          class: 'A',
          room: 'R102',
          timeSlot: createMockTimeSlot({ day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }),
        },
      ],
    });

    const before = JSON.stringify(state);
    const result = move.generate(state, 1000);

    expect(result).toBe(state);
    expect(JSON.stringify(state)).toBe(before);
  });

  test('is registered in the solver factory and can receive attempts on no-prodi-conflict states', async () => {
    Math.random = () => 0;

    const moveNames = buildMoveGenerators().map((move) => move.name);
    expect(moveNames).toContain('Fix Prodi Conflict');

    const initialState = createMockState({
      rooms: [
        createMockRoom({ Code: 'R101', Type: 'Lecture Hall', Capacity: 40 }),
        createMockRoom({ Code: 'R102', Type: 'Lecture Hall', Capacity: 40 }),
      ],
      customEntries: [
        {
          classId: 'CS101',
          prodi: 'TI',
          class: 'A',
          room: 'R101',
          lecturers: ['D001'],
          timeSlot: createMockTimeSlot({ day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }),
        },
        {
          classId: 'CS102',
          prodi: 'TI',
          class: 'A',
          room: 'R102',
          lecturers: ['D002'],
          timeSlot: createMockTimeSlot({ day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }),
        },
      ],
    });

    initialState.availableTimeSlots = [
      createMockTimeSlot({ day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }),
      createMockTimeSlot({ day: 'Tuesday', startTime: '08:00', endTime: '09:30', period: 1 }),
    ];

    const solver = new SimulatedAnnealing(
      initialState,
      buildConstraints(),
      buildMoveGenerators(),
      {
        initialTemperature: 10,
        minTemperature: 0.0001,
        coolingRate: 0.9,
        maxIterations: 5,
        hardConstraintWeight: 100000,
        cloneState: (state) => JSON.parse(JSON.stringify(state)),
        logging: {
          enabled: false,
          level: 'info',
          logInterval: 100,
        },
      },
    );

    const solution = await solver.solve();

    expect(solution.operatorStats['Fix Prodi Conflict']?.attempts ?? 0).toBeGreaterThan(0);
    expect(solution.operatorStats['Fix Lecturer Conflict']?.attempts ?? 0).toBe(0);
    expect(solution.operatorStats['Fix Room Conflict']?.attempts ?? 0).toBe(0);
    expect(solution.operatorStats['Fix Room Capacity']?.attempts ?? 0).toBe(0);
  });

  test('preserves targeted repair metadata alongside the existing hard repair operators', () => {
    const moveMetadata = new Map(
      [
        new FixLecturerConflict(),
        new FixRoomConflict(),
        new FixRoomCapacity(),
        new FixProdiConflict(),
      ].map((move) => [move.name, move.targetConstraintKeys]),
    );

    expect(moveMetadata.get('Fix Prodi Conflict')).toEqual(['no_prodi_conflict']);
  });
});
