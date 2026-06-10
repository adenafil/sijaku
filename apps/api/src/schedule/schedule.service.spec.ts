import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';

import { ScheduleService } from './schedule.service';
import { ActivityLogService } from '../common/activity-log.service';

jest.mock('@sijaku/database', () => ({
  ...jest.requireActual('@sijaku/database'),
  prisma: {
    scheduleEntry: {
      findMany: jest.fn(),
    },
    optimizationResult: {
      findUnique: jest.fn(),
    },
    course: {
      findMany: jest.fn(),
    },
    room: {
      findMany: jest.fn(),
    },
    lecturer: {
      findMany: jest.fn(),
    },
  },
}));

import { prisma } from '@sijaku/database';

describe('ScheduleService (worker validation)', () => {
  let service: ScheduleService;
  const mockActivityLogService = {
    logActivity: jest.fn(),
  };

  const ALL_CONSTRAINT_NAMES = [
    'No Lecturer Conflict',
    'No Room Conflict',
    'Room Capacity',
    'No Prodi Conflict',
    'Class Type Time Match',
    'Magister Management Schedule Window',
    'Magister Management Sequential Classes',
    'Saturday Restriction',
    'Friday Time Restriction',
    'No Friday Pray Conflict',
    'No Prayer Time Start',
    'Lecturer Unavailability',
    'Daily Campus Consistency',
    'Max Daily Periods',
  ] as const;

  const LEGACY_SOFT_CONSTRAINT_NAMES = [
    'Compactness',
    'Prayer Time Overlap',
    'Evening Class Priority',
    'Overflow Penalty',
    'Class Daily Course Load Preference',
    'Preferred Room',
    'Preferred Time',
    'Transit Time',
    'Research Day',
  ] as const;

  const optimizationId = 'opt-1';

  const rooms = [
    { id: 'room-1', code: 'G3-R1', name: 'G3-R1', location: 'A', type: 'THEORY', capacity: 40 },
    { id: 'room-2', code: 'G3-R2', name: 'G3-R2', location: 'A', type: 'THEORY', capacity: 40 },
    { id: 'room-3', code: 'CM-206', name: 'CM-206', location: 'B', type: 'THEORY', capacity: 40 },
  ];

  const lecturers = [
    {
      id: 'lec-1',
      code: 'D001',
      name: 'Lecturer 1',
      prodi: { code: 'IF' },
      researchDays: [],
      preferredTimes: [],
      transitTime: 10,
      maxDailyPeriods: 8,
      preferredRoom: null,
    },
    {
      id: 'lec-2',
      code: 'D002',
      name: 'Lecturer 2',
      prodi: { code: 'IF' },
      researchDays: [],
      preferredTimes: [],
      transitTime: 10,
      maxDailyPeriods: 8,
      preferredRoom: null,
    },
  ];

  const courses = [
    {
      id: 'course-1',
      code: 'MK001',
      name: 'Algoritma',
      kelas: 'IF-1A',
      prodi: { name: 'Informatika' },
      courseClasses: [
        {
          prodiId: 'prodi-if',
          className: 'IF-1A',
          sortOrder: 1,
          prodi: { name: 'Informatika', code: 'IF' },
        },
      ],
      sks: 2,
      shouldOnTheLab: false,
      peserta: 30,
      classType: 'PAGI',
      lecturers: [{ lecturer: { code: 'D001' } }],
    },
    {
      id: 'course-2',
      code: 'MK002',
      name: 'Basis Data',
      kelas: 'IF-1B',
      prodi: { name: 'Informatika' },
      courseClasses: [
        {
          prodiId: 'prodi-if',
          className: 'IF-1B',
          sortOrder: 1,
          prodi: { name: 'Informatika', code: 'IF' },
        },
      ],
      sks: 2,
      shouldOnTheLab: false,
      peserta: 30,
      classType: 'PAGI',
      lecturers: [{ lecturer: { code: 'D002' } }],
    },
  ];

  const baselineEntries = [
    {
      id: 'schedule-1',
      courseId: 'course-1',
      lecturerId: 'lec-1',
      roomId: 'room-1',
      day: 'MONDAY',
      startSlot: 1,
      duration: 2,
    },
    {
      id: 'schedule-2',
      courseId: 'course-2',
      lecturerId: 'lec-2',
      roomId: 'room-2',
      day: 'MONDAY',
      startSlot: 1,
      duration: 2,
    },
  ];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScheduleService,
        {
          provide: ActivityLogService,
          useValue: mockActivityLogService,
        },
      ],
    }).compile();

    service = module.get<ScheduleService>(ScheduleService);
    jest.clearAllMocks();

    (prisma.scheduleEntry.findMany as jest.Mock).mockResolvedValue(baselineEntries);
    (prisma.optimizationResult.findUnique as jest.Mock).mockResolvedValue({ versionId: 'version-default' });
    (prisma.course.findMany as jest.Mock).mockResolvedValue(courses);
    (prisma.room.findMany as jest.Mock).mockResolvedValue(rooms);
    (prisma.lecturer.findMany as jest.Mock).mockResolvedValue(lecturers);
  });

  it('should allow save when no hard violations are introduced', async () => {
    const result = await service.validateWithWorker({
      optimizationId,
      changes: [
        {
          action: 'update',
          scheduleId: 'schedule-1',
          data: {
            day: 'MONDAY' as any,
            startSlot: 1,
            roomId: 'room-1',
          },
        },
      ],
    });

    expect(result.canSave).toBe(true);
    expect(result.summary.hardViolationCount).toBe(0);
  });

  it('should block save when update introduces room conflict', async () => {
    const result = await service.validateWithWorker({
      optimizationId,
      changes: [
        {
          action: 'update',
          scheduleId: 'schedule-2',
          data: {
            roomId: 'room-1',
            day: 'MONDAY' as any,
            startSlot: 1,
          },
        },
      ],
    });

    expect(result.canSave).toBe(false);
    expect(result.summary.hardViolationCount).toBeGreaterThan(0);
    expect(result.hardViolations.some((v) => /room/i.test(v.constraintName))).toBe(true);
  });

  it('should throw bad request for create action without required fields', async () => {
    await expect(
      service.validateWithWorker({
        optimizationId,
        changes: [
          {
            action: 'create',
            data: {
              courseId: 'course-1',
            },
          },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('should throw not found when update schedule id is out of optimization scope', async () => {
    await expect(
      service.validateWithWorker({
        optimizationId,
        changes: [
          {
            action: 'update',
            scheduleId: 'schedule-unknown',
            data: {
              roomId: 'room-1',
            },
          },
        ],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('should treat slot 11 as 15:30 (not 15:50) when validating class type', async () => {
    const result = await service.validateWithWorker({
      optimizationId,
      changes: [
        {
          action: 'update',
          scheduleId: 'schedule-1',
          data: {
            day: 'MONDAY' as any,
            startSlot: 11,
          },
        },
      ],
    });

    const classTypeViolations = result.hardViolations.filter(
      (violation) => violation.constraintName === 'Class Type Time Match',
    );

    expect(classTypeViolations.length).toBe(0);
    expect(
      result.hardViolations.some((violation) =>
        violation.description.includes('15:50'),
      ),
    ).toBe(false);
  });

  it('should evaluate all hard and soft constraints through worker checker', async () => {
    const result = await service.validateWithWorker({
      optimizationId,
      changes: [],
    });

    expect(result).toHaveProperty('scores');

    for (const constraintName of ALL_CONSTRAINT_NAMES) {
      expect(result.scores).toHaveProperty(constraintName);
    }

    for (const constraintName of LEGACY_SOFT_CONSTRAINT_NAMES) {
      expect(result.scores).not.toHaveProperty(constraintName);
    }
  });

  it('should treat max daily periods overload as a soft violation and still allow save', async () => {
    (prisma.scheduleEntry.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'schedule-1',
        courseId: 'course-1',
        lecturerId: 'lec-1',
        roomId: 'room-1',
        day: 'MONDAY',
        startSlot: 1,
        duration: 5,
      },
      {
        id: 'schedule-2',
        courseId: 'course-2',
        lecturerId: 'lec-1',
        roomId: 'room-2',
        day: 'MONDAY',
        startSlot: 7,
        duration: 5,
      },
    ]);
    (prisma.course.findMany as jest.Mock).mockResolvedValue([
      {
        ...courses[0],
        sks: 5,
        lecturers: [{ lecturer: { code: 'D001' } }],
      },
      {
        ...courses[1],
        sks: 5,
        lecturers: [{ lecturer: { code: 'D001' } }],
      },
    ]);

    const result = await service.validateWithWorker({
      optimizationId,
      changes: [],
    });

    expect(result.canSave).toBe(true);
    expect(
      result.softViolations.some(
        (violation) => violation.constraintName === 'Max Daily Periods',
      ),
    ).toBe(true);
    expect(
      result.hardViolations.some(
        (violation) => violation.constraintName === 'Max Daily Periods',
      ),
    ).toBe(false);
  });

  it('should not include legacy soft violations in worker validation output', async () => {
    const result = await service.validateWithWorker({
      optimizationId,
      changes: [
        {
          action: 'update',
          scheduleId: 'schedule-1',
          data: {
            roomId: 'room-3',
            day: 'MONDAY' as any,
            startSlot: 1,
          },
        },
      ],
    });

    for (const constraintName of LEGACY_SOFT_CONSTRAINT_NAMES) {
      expect(
        result.softViolations.some(
          (violation) => violation.constraintName === constraintName,
        ),
      ).toBe(false);
    }
  });

  it('should report daily campus consistency when a lecturer switches campus after the first class', async () => {
    (prisma.scheduleEntry.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'schedule-1',
        courseId: 'course-1',
        lecturerId: 'lec-1',
        roomId: 'room-1',
        day: 'MONDAY',
        startSlot: 1,
        duration: 2,
      },
      {
        id: 'schedule-2',
        courseId: 'course-2',
        lecturerId: 'lec-1',
        roomId: 'room-2',
        day: 'MONDAY',
        startSlot: 3,
        duration: 2,
      },
    ]);
    (prisma.course.findMany as jest.Mock).mockResolvedValue([
      {
        ...courses[0],
        lecturers: [{ lecturer: { code: 'D001' } }],
      },
      {
        ...courses[1],
        lecturers: [{ lecturer: { code: 'D001' } }],
      },
    ]);

    const result = await service.validateWithWorker({
      optimizationId,
      changes: [
        {
          action: 'update',
          scheduleId: 'schedule-2',
          data: {
            roomId: 'room-3',
            day: 'MONDAY' as any,
            startSlot: 3,
          },
        },
      ],
    });

    expect(
      result.softViolations.some(
        (violation) => violation.constraintName === 'Daily Campus Consistency',
      ),
    ).toBe(true);
  });
});
