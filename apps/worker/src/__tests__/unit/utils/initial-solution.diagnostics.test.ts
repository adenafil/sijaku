import { beforeEach, describe, expect, test } from 'bun:test';
import type {
  ClassRequirement,
  ScheduleEntry,
  TimetableInput,
} from '../../../types/index.js';
import {
  evaluateForcePlacementForTesting,
  generateInitialSolution,
} from '../../../utils/initial-solution.js';
import {
  auditAudienceGroupFeasibility,
  diagnoseInitialPlacementFailure,
} from '../../../utils/initial-solution-diagnostics.js';
import {
  TIME_SLOTS_PAGI,
  TIME_SLOTS_SORE,
  calculateEndTime,
  initializeTimeSlots,
  isValidFridayStartTime,
  timeToMinutes,
} from '../../../utils/index.js';

function createLecturer(code: string) {
  return {
    'Prodi Code': 'MR',
    Code: code,
    Name: `Lecturer ${code}`,
    Prefered_Time: '',
    Research_Day: '',
    Transit_Time: 0,
    Max_Daily_Periods: 8,
    Prefered_Room: '',
  };
}

function createBaseClass(
  overrides: Partial<ClassRequirement> = {},
): ClassRequirement {
  return {
    Prodi: 'MAGISTER RISET',
    Kelas: 'MR-6S',
    Kode_Matakuliah: 'MR601',
    Mata_Kuliah: 'Seminar Riset',
    SKS: 2,
    Jenis: 'WAJIB',
    Peserta: 25,
    Lecturers: 'DSN01',
    Class_Type: 'sore',
    should_on_the_lab: 'no',
    rooms: 'R101',
    ...overrides,
  };
}

function overlapsFridayPrayerWindow(
  startTime: string,
  endTime: string,
): boolean {
  const prayerStart = 11 * 60 + 40;
  const prayerEnd = 13 * 60 + 10;
  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);

  return startMinutes < prayerEnd && endMinutes >= prayerStart;
}

function createAudienceBlockingSchedule(
  targetClass: ClassRequirement,
): ScheduleEntry[] {
  const targetLecturer = String(targetClass.Lecturers || '').trim() || 'DSN01';

  return TIME_SLOTS_SORE.filter((slot) => slot.day !== 'Saturday')
    .map((slot, index) => {
      const calc = calculateEndTime(
        slot.startTime,
        targetClass.SKS || 2,
        slot.day,
      );
      if (
        slot.day === 'Friday' &&
        (!isValidFridayStartTime(slot.startTime) ||
          overlapsFridayPrayerWindow(slot.startTime, calc.endTime))
      ) {
        return null;
      }

      return {
        classId: `BLOCK-${index + 1}`,
        className: `Blocking ${index + 1}`,
        class: 'MR-6S',
        prodi: 'MAGISTER RISET',
        lecturers: [`OTHER-${index + 1}`].filter(
          (code) => code !== targetLecturer,
        ),
        allowedRooms: ['R101'],
        room: 'R101',
        timeSlot: {
          day: slot.day,
          startTime: slot.startTime,
          endTime: calc.endTime,
          period: slot.period,
        },
        sks: targetClass.SKS || 2,
        needsLab: false,
        participants: 25,
        classType: 'sore',
        prayerTimeAdded: calc.prayerTimeAdded,
        isOverflowToLab: false,
        usedRoomWhitelistFallback: false,
        hasRoomCapacityOverflow: false,
      } satisfies ScheduleEntry;
    })
    .filter((entry): entry is ScheduleEntry => entry !== null);
}

function createBlockingClassesForSlots(
  targetClass: ClassRequirement,
  slots: Array<{ day: string; startTime: string; period: number }>,
  options: {
    sharedLecturerSlotKey?: string;
    roomCode?: string;
    classType?: string;
    sks?: number;
    lecturerCode?: string;
  } = {},
): ClassRequirement[] {
  return slots.map((slot, index) => {
    const slotKey = `${slot.day}::${slot.startTime}`;
    const lecturer =
      options.lecturerCode ??
      (options.sharedLecturerSlotKey === slotKey
        ? String(targetClass.Lecturers || 'DSN01')
        : `BLK${index + 1}`);

    return createBaseClass({
      Kode_Matakuliah: `BLK-${index + 1}`,
      Mata_Kuliah: `Blocking ${index + 1}`,
      Lecturers: lecturer,
      Class_Type: options.classType ?? targetClass.Class_Type,
      rooms: options.roomCode ?? 'R101',
      SKS: options.sks ?? targetClass.SKS,
      Prodi: targetClass.Prodi,
      Kelas: targetClass.Kelas,
    });
  });
}

function pickFirstSlotPerDay(
  slots: Array<{ day: string; startTime: string; period: number }>,
  excludedDays: string[] = [],
) {
  const seen = new Set<string>();

  return slots.filter((slot) => {
    if (excludedDays.includes(slot.day)) {
      return false;
    }
    if (seen.has(slot.day)) {
      return false;
    }

    seen.add(slot.day);
    return true;
  });
}

function createOversubscribedEveningInput(): TimetableInput {
  const classes = Array.from({ length: 7 }, (_, index) =>
    createBaseClass({
      Kode_Matakuliah: `MR6S-${index + 1}`,
      Mata_Kuliah: `Kelas Sore ${index + 1}`,
      SKS: 6,
      Lecturers: `DSN${index + 1}`,
      rooms: 'R101, R102',
    }),
  );

  return {
    rooms: [
      { Code: 'R101', Name: 'Room 101', Type: 'theory', Capacity: 40 },
      { Code: 'R102', Name: 'Room 102', Type: 'theory', Capacity: 40 },
    ],
    lecturers: classes.map((classReq, index) =>
      createLecturer(`DSN${index + 1}`),
    ),
    classes,
  };
}

describe('initial solution diagnostics', () => {
  beforeEach(() => {
    initializeTimeSlots();
  });

  test('reports classes without lecturers as unplaced instead of returning a partial solution silently', () => {
    const data: TimetableInput = {
      rooms: [{ Code: 'R101', Name: 'Room 101', Type: 'theory', Capacity: 40 }],
      lecturers: [],
      classes: [createBaseClass({ Lecturers: '' })],
    };

    const result = generateInitialSolution(data, {
      randomize: false,
      seed: 42,
    });

    expect(result.schedule).toHaveLength(0);
    expect(result.initialPlacementReport.unplacedClasses).toEqual([
      expect.objectContaining({
        courseCode: 'MR601',
        reason: 'no_lecturer',
      }),
    ]);
    expect(result.initialPlacementReport.placedCount).toBe(0);
  });

  test('classifies room-driven failures when no compatible room exists even after fallback', () => {
    const data: TimetableInput = {
      rooms: [{ Code: 'R101', Name: 'Room 101', Type: 'theory', Capacity: 40 }],
      lecturers: [createLecturer('DSN01')],
      classes: [
        createBaseClass({
          Kode_Matakuliah: 'LAB601',
          Mata_Kuliah: 'Lab Wajib',
          should_on_the_lab: 'yes',
          Lecturers: 'DSN01',
        }),
      ],
    };

    const audit = auditAudienceGroupFeasibility(data);
    const diagnostics = diagnoseInitialPlacementFailure(
      data,
      [],
      data.classes[0]!,
      audit,
    );

    expect(diagnostics.failureReason).toBe('no_compatible_room');
    expect(diagnostics.compatibleRoomsIgnoringCapacityCount).toBe(0);
  });

  test('classifies audience-slot failures when the class-group blocks every valid slot', () => {
    const targetClass = createBaseClass({
      Lecturers: 'DSN01',
      rooms: 'R101, R102',
    });
    const data: TimetableInput = {
      rooms: [
        { Code: 'R101', Name: 'Room 101', Type: 'theory', Capacity: 40 },
        { Code: 'R102', Name: 'Room 102', Type: 'theory', Capacity: 40 },
      ],
      lecturers: [createLecturer('DSN01')],
      classes: [targetClass],
    };

    const blockingSchedule = createAudienceBlockingSchedule(targetClass);
    const audit = auditAudienceGroupFeasibility(data);
    const diagnostics = diagnoseInitialPlacementFailure(
      data,
      blockingSchedule,
      targetClass,
      audit,
    );

    expect(diagnostics.failureReason).toBe(
      'no_valid_timeslot_due_to_audience_conflict',
    );
    expect(diagnostics.compatibleRoomsIgnoringCapacityCount).toBeGreaterThan(0);
    expect(diagnostics.validSlotsIgnoringAudienceCount).toBeGreaterThan(0);
    expect(diagnostics.validSlotsIgnoringLecturerCount).toBe(0);
  });

  test('reports oversubscribed sore audience groups in the feasibility audit', () => {
    const data = createOversubscribedEveningInput();

    const audit = auditAudienceGroupFeasibility(data);
    const warning = audit.warnings.find((entry) => entry.group === 'MR-6S');

    expect(warning).toBeDefined();
    expect(warning?.classType).toBe('sore');
    expect(warning?.demandCount).toBe(7);
    expect(warning?.maximumPlacements ?? 0).toBeLessThan(7);
  });

  test('logs structural infeasibility for MR-6S-style evening oversubscription', () => {
    const data = createOversubscribedEveningInput();
    const warnings: string[] = [];
    const originalWarn = console.warn;

    console.warn = (message?: unknown, ...rest: unknown[]) => {
      warnings.push([message, ...rest].join(' '));
    };

    try {
      const result = generateInitialSolution(data, {
        randomize: false,
        seed: 42,
      });

      expect(result.schedule.length).toBe(data.classes.length);
    } finally {
      console.warn = originalWarn;
    }

    expect(
      warnings.some((message) =>
        message.includes('Structural audience infeasibility: MR-6S'),
      ),
    ).toBe(true);
    expect(warnings.some((message) => message.includes('Force placed'))).toBe(
      true,
    );
  });

  test('force places classes blocked by audience conflicts instead of dropping them', () => {
    const targetClass = createBaseClass({
      Kode_Matakuliah: 'MR602',
      Mata_Kuliah: 'Seminar Lanjutan',
      rooms: 'R101, R102',
    });
    const dailySoreBlockers = pickFirstSlotPerDay(TIME_SLOTS_SORE, [
      'Saturday',
    ]);
    const blockingClasses = createBlockingClassesForSlots(
      targetClass,
      dailySoreBlockers,
      { roomCode: 'R101', sks: 6 },
    );

    const data: TimetableInput = {
      rooms: [
        { Code: 'R101', Name: 'Room 101', Type: 'theory', Capacity: 40 },
        { Code: 'R102', Name: 'Room 102', Type: 'theory', Capacity: 40 },
      ],
      lecturers: [
        createLecturer('DSN01'),
        ...blockingClasses.map((classReq) =>
          createLecturer(classReq.Lecturers),
        ),
      ],
      classes: [...blockingClasses, targetClass],
    };

    const result = generateInitialSolution(data, {
      randomize: false,
      seed: 42,
    });
    const forcedEntry = result.schedule.find(
      (entry) => entry.classId === 'MR602',
    );

    expect(result.schedule).toHaveLength(data.classes.length);
    expect(forcedEntry?.initialPlacementMode).toBe('forced_min_violation');
    expect(forcedEntry?.initialViolationSummary).toEqual(
      expect.arrayContaining([expect.stringContaining('audience_conflict:')]),
    );
  });

  test('force placement picks the minimum-violation candidate instead of the first candidate', () => {
    const targetClass = createBaseClass({
      Prodi: 'INFORMATIKA',
      Kelas: 'IF-1A',
      Kode_Matakuliah: 'IF201',
      Mata_Kuliah: 'Struktur Data',
      Class_Type: 'sore',
      Lecturers: 'DSN01',
      rooms: 'R101, R102',
    });
    const dailyEveningBlockers = pickFirstSlotPerDay(TIME_SLOTS_SORE, [
      'Saturday',
    ]);
    const firstSlotKey = `${dailyEveningBlockers[0]?.day}::${dailyEveningBlockers[0]?.startTime}`;
    const blockingClasses = createBlockingClassesForSlots(
      targetClass,
      dailyEveningBlockers,
      {
        roomCode: 'R101',
        sharedLecturerSlotKey: firstSlotKey,
        classType: 'sore',
        sks: 6,
      },
    );

    const data: TimetableInput = {
      rooms: [
        { Code: 'R101', Name: 'Room 101', Type: 'theory', Capacity: 40 },
        { Code: 'R102', Name: 'Room 102', Type: 'theory', Capacity: 40 },
      ],
      lecturers: [
        createLecturer('DSN01'),
        ...blockingClasses.map((classReq) =>
          createLecturer(classReq.Lecturers),
        ),
      ],
      classes: [...blockingClasses, targetClass],
    };

    const result = generateInitialSolution(data, {
      randomize: false,
      seed: 42,
    });
    const forcedEntry = result.schedule.find(
      (entry) => entry.classId === 'IF201',
    );

    expect(forcedEntry?.initialPlacementMode).toBe('forced_min_violation');
    expect(
      `${forcedEntry?.timeSlot.day}::${forcedEntry?.timeSlot.startTime}`,
    ).not.toBe(firstSlotKey);
    expect(forcedEntry?.initialViolationSummary).not.toEqual(
      expect.arrayContaining([expect.stringContaining('lecturer_conflict:')]),
    );
  });

  test('force placement may violate timing rules when that is less bad than weekday conflicts', () => {
    const targetClass = createBaseClass({
      Prodi: 'INFORMATIKA',
      Kelas: 'IF-2A',
      Kode_Matakuliah: 'IF301',
      Mata_Kuliah: 'Basis Data',
      Class_Type: 'sore',
      Lecturers: 'DSN01',
      rooms: 'R101',
    });
    const weekdayEveningBlockers = pickFirstSlotPerDay(TIME_SLOTS_SORE, [
      'Saturday',
    ]);
    const blockingClasses = createBlockingClassesForSlots(
      targetClass,
      weekdayEveningBlockers,
      {
        roomCode: 'R101',
        classType: 'sore',
        sks: 6,
        lecturerCode: 'DSN01',
      },
    );

    const data: TimetableInput = {
      rooms: [{ Code: 'R101', Name: 'Room 101', Type: 'theory', Capacity: 40 }],
      lecturers: [createLecturer('DSN01')],
      classes: [...blockingClasses, targetClass],
    };

    const result = generateInitialSolution(data, {
      randomize: false,
      seed: 42,
    });
    const forcedEntry = result.schedule.find(
      (entry) => entry.classId === 'IF301',
    );

    expect(forcedEntry?.initialPlacementMode).toBe('forced_min_violation');
    expect(
      timeToMinutes(forcedEntry?.timeSlot.startTime ?? '23:59'),
    ).toBeLessThan(15 * 60 + 30);
    expect(forcedEntry?.initialViolationSummary).toEqual(
      expect.arrayContaining(['class_type']),
    );
  });

  test('uses only MM window slots for diagnostics and initial placement candidates', () => {
    const targetClass = createBaseClass({
      Prodi: 'S2 Manajemen',
      Class_Type: 'pagi',
      Kelas: 'MM-1A',
      Kode_Matakuliah: 'MM701',
      Mata_Kuliah: 'Kepemimpinan',
    });
    const data: TimetableInput = {
      rooms: [{ Code: 'R101', Name: 'Room 101', Type: 'theory', Capacity: 40 }],
      lecturers: [createLecturer('DSN01')],
      classes: [targetClass],
    };

    const audit = auditAudienceGroupFeasibility(data);
    const diagnostics = diagnoseInitialPlacementFailure(
      data,
      [],
      targetClass,
      audit,
    );
    const result = generateInitialSolution(data, {
      randomize: false,
      seed: 42,
    });
    const placedEntry = result.schedule.find(
      (entry) => entry.classId === 'MM701',
    );

    expect(diagnostics.structurallyValidSlotCount).toBeGreaterThan(0);
    expect(placedEntry).toBeDefined();
    expect(['Thursday', 'Friday', 'Saturday']).toContain(
      placedEntry?.timeSlot.day ?? '',
    );
    if (
      placedEntry?.timeSlot.day === 'Thursday' ||
      placedEntry?.timeSlot.day === 'Friday'
    ) {
      expect(['15:30', '18:30']).toContain(placedEntry.timeSlot.startTime);
    }
    expect(['16:20', '17:10', '19:20', '20:10']).not.toContain(
      placedEntry?.timeSlot.startTime ?? '',
    );
  });

  test('does not split MM audience feasibility by pagi vs sore classType', () => {
    const mmClasses = Array.from({ length: 7 }, (_, index) =>
      createBaseClass({
        Prodi: 'Magister Management',
        Kelas: 'MM-1A',
        Kode_Matakuliah: `MM80${index + 1}`,
        Class_Type: index % 2 === 0 ? 'pagi' : 'sore',
        Lecturers: `DSN0${index + 1}`,
        SKS: 6,
        rooms: 'R101, R102',
      }),
    );

    const data: TimetableInput = {
      rooms: [
        { Code: 'R101', Name: 'Room 101', Type: 'theory', Capacity: 40 },
        { Code: 'R102', Name: 'Room 102', Type: 'theory', Capacity: 40 },
      ],
      lecturers: mmClasses.map((classReq) =>
        createLecturer(classReq.Lecturers),
      ),
      classes: mmClasses,
    };

    const audit = auditAudienceGroupFeasibility(data);
    const warning = audit.warnings.find((entry) => entry.group === 'MM-1A');

    expect(warning?.classType).toBe('magister_management_window');
    expect(warning?.demandCount).toBe(7);
  });

  test('force placement uses magister_management_window violation label for illegal MM slots', () => {
    const targetClass = createBaseClass({
      Prodi: 'Magister Manajemen',
      Kelas: 'MM-2A',
      Kode_Matakuliah: 'MM901',
      Class_Type: 'pagi',
      Lecturers: 'DSN01',
      rooms: 'R101',
    });
    const mmWindowSlots = [...TIME_SLOTS_PAGI, ...TIME_SLOTS_SORE].filter(
      (slot) =>
        slot.day === 'Saturday' ||
        ((slot.day === 'Thursday' || slot.day === 'Friday') &&
          timeToMinutes(slot.startTime) >= 15 * 60 + 30),
    );
    const blockingClasses = createBlockingClassesForSlots(
      targetClass,
      mmWindowSlots,
      {
        roomCode: 'R101',
        classType: 'pagi',
        sks: 6,
        lecturerCode: 'DSN01',
      },
    );

    const data: TimetableInput = {
      rooms: [{ Code: 'R101', Name: 'Room 101', Type: 'theory', Capacity: 40 }],
      lecturers: [createLecturer('DSN01')],
      classes: [...blockingClasses, targetClass],
    };

    const result = generateInitialSolution(data, {
      randomize: false,
      seed: 42,
    });
    const forcedEntry = result.schedule.find(
      (entry) => entry.classId === 'MM901',
    );

    expect(forcedEntry?.initialPlacementMode).toBe('forced_min_violation');
    expect(forcedEntry?.initialViolationSummary).toEqual(
      expect.arrayContaining(['magister_management_window']),
    );
  });

  test('greedy initial solution packs MM classes contiguously when a chain is available', () => {
    const mmClasses = [
      createBaseClass({
        Prodi: 'Magister Manajemen',
        Kelas: 'MM-9A',
        Kode_Matakuliah: 'MM911',
        Mata_Kuliah: 'MM Block 1',
        SKS: 3,
        Class_Type: 'pagi',
        Lecturers: 'MM01',
        rooms: 'R101',
      }),
      createBaseClass({
        Prodi: 'Magister Manajemen',
        Kelas: 'MM-9A',
        Kode_Matakuliah: 'MM912',
        Mata_Kuliah: 'MM Block 2',
        SKS: 3,
        Class_Type: 'pagi',
        Lecturers: 'MM02',
        rooms: 'R101',
      }),
    ];

    const data: TimetableInput = {
      rooms: [{ Code: 'R101', Name: 'Room 101', Type: 'theory', Capacity: 40 }],
      lecturers: [createLecturer('MM01'), createLecturer('MM02')],
      classes: mmClasses,
    };

    const result = generateInitialSolution(data, {
      randomize: false,
      seed: 42,
    });
    const placed = result.schedule
      .filter((entry) => entry.class === 'MM-9A')
      .sort(
        (left, right) =>
          timeToMinutes(left.timeSlot.startTime) -
          timeToMinutes(right.timeSlot.startTime),
      );

    expect(placed).toHaveLength(2);
    expect(placed[0]?.timeSlot.day).toBe(placed[1]?.timeSlot.day);
    expect(placed[0]?.timeSlot.endTime).toBe(placed[1]?.timeSlot.startTime);
  });

  test('force placement emits magister_management_sequence_gap for broken MM chains', () => {
    const evaluation = evaluateForcePlacementForTesting(
      [
        {
          classId: 'MMB1',
          className: 'MM Block',
          class: 'MM-3A',
          prodi: 'Magister Manajemen',
          lecturers: ['BLK1'],
          allowedRooms: ['R101'],
          room: 'R101',
          timeSlot: {
            day: 'Saturday',
            startTime: '07:30',
            endTime: '10:00',
            period: 1,
          },
          sks: 3,
          needsLab: false,
          participants: 25,
          classType: 'pagi',
          prayerTimeAdded: 0,
          isOverflowToLab: false,
        },
      ],
      ['Magister Manajemen'],
      ['MM-3A'],
      ['DSN01'],
      3,
      25,
      false,
      'pagi',
      ['R101'],
      { day: 'Saturday', startTime: '15:30', endTime: '18:20', period: 2 },
      '18:20',
      { Code: 'R101', Name: 'Room 101', Type: 'theory', Capacity: 40 },
      0,
    );

    expect(evaluation.violationSummary).toEqual(
      expect.arrayContaining(['magister_management_sequence_gap']),
    );
    expect(evaluation.sequenceGapViolationFlag).toBe(1);
  });
});
