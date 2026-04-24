import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { prisma } from '@sijaku/database';
import { ActivityType, Prisma, DayOfWeek } from '@prisma/client';
import { ConstraintChecker } from '@sijaku/worker';
import {
  CreateScheduleDto,
  UpdateScheduleDto,
  CheckConflictDto,
  ConflictResultDto,
  ConflictDetail,
  ScheduleFiltersDto,
  ValidateScheduleWithWorkerDto,
  ValidateScheduleChangeDataDto,
} from './dto/schedule.dto';
import { ActivityLogService } from '../common/activity-log.service';
import {
  buildRoomLabel,
  buildScheduleLabel,
  isEmptyObject,
  pickChangedFields,
  scheduleTimeRange,
} from '../common/activity-log.helpers';

const SLOT_TIME_RANGES = [
  { start: '07:30', end: '08:20' },
  { start: '08:20', end: '09:10' },
  { start: '09:10', end: '10:00' },
  { start: '10:00', end: '10:50' },
  { start: '10:50', end: '11:40' },
  { start: '11:40', end: '12:30' },
  { start: '12:30', end: '13:20' },
  { start: '13:20', end: '14:10' },
  { start: '14:10', end: '15:00' },
  { start: '15:00', end: '15:30' },
  { start: '15:30', end: '16:20' },
  { start: '16:20', end: '17:10' },
  { start: '17:10', end: '18:00' },
  { start: '18:00', end: '18:30' },
  { start: '18:30', end: '19:20' },
  { start: '19:20', end: '20:10' },
  { start: '20:10', end: '21:00' },
] as const;

const BREAK_WINDOWS = [
  { start: '11:40', end: '12:30' },
  { start: '15:00', end: '15:30' },
  { start: '18:00', end: '18:30' },
] as const;

function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(totalMinutes: number): string {
  const normalized = Math.max(0, totalMinutes);
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

/**
 * Helper function to convert slot number to start time.
 * Uses unified break-aware slot mapping (same as web schedule grid).
 */
function slotToTime(slot: number): string {
  const slotRange = SLOT_TIME_RANGES[slot - 1];
  if (slotRange) {
    return slotRange.start;
  }

  // Fallback for out-of-range legacy values.
  const firstSlotMinutes = 7 * 60 + 30;
  return minutesToTime(firstSlotMinutes + (slot - 1) * 50);
}

function slotToEndTime(slot: number): string {
  const slotRange = SLOT_TIME_RANGES[slot - 1];
  if (slotRange) {
    return slotRange.end;
  }
  return addTime(slotToTime(slot), 50);
}

/**
 * Helper function to add time (in format HH:MM) with duration in minutes
 */
function addTime(startTime: string, durationMinutes: number): string {
  const [hours, minutes] = startTime.split(':').map(Number);
  const totalMinutes = hours * 60 + minutes + durationMinutes;

  return minutesToTime(totalMinutes);
}

/**
 * Calculate end time from effective teaching duration (duration x 50),
 * skipping break windows.
 */
function calculateEndTimeWithBreaks(startTime: string, duration: number): string {
  let remainingTeachingMinutes = duration * 50;
  let currentMinutes = timeToMinutes(startTime);

  while (remainingTeachingMinutes > 0) {
    const activeBreak = BREAK_WINDOWS.find(
      (window) =>
        currentMinutes >= timeToMinutes(window.start) &&
        currentMinutes < timeToMinutes(window.end),
    );

    if (activeBreak) {
      currentMinutes = timeToMinutes(activeBreak.end);
      continue;
    }

    const nextBreakStart = BREAK_WINDOWS.map((window) => timeToMinutes(window.start)).find(
      (start) => start > currentMinutes,
    );

    const availableWindow = nextBreakStart
      ? nextBreakStart - currentMinutes
      : remainingTeachingMinutes;

    const taughtNow = Math.min(remainingTeachingMinutes, availableWindow);
    currentMinutes += taughtNow;
    remainingTeachingMinutes -= taughtNow;
  }

  return minutesToTime(currentMinutes);
}

/**
 * Convert DayOfWeek enum to readable day name
 */
function dayToReadable(day: string): string {
  const dayMap: Record<string, string> = {
    'MONDAY': 'Senin',
    'TUESDAY': 'Selasa',
    'WEDNESDAY': 'Rabu',
    'THURSDAY': 'Kamis',
    'FRIDAY': 'Jumat',
    'SATURDAY': 'Sabtu',
    'SUNDAY': 'Minggu',
  };
  return dayMap[day] || day;
}

function dayEnumToEnglish(day: string): string {
  const dayMap: Record<string, string> = {
    MONDAY: 'Monday',
    TUESDAY: 'Tuesday',
    WEDNESDAY: 'Wednesday',
    THURSDAY: 'Thursday',
    FRIDAY: 'Friday',
    SATURDAY: 'Saturday',
    SUNDAY: 'Sunday',
  };
  return dayMap[day] || day;
}

function hasPrayerOverlap(startTime: string, endTime: string): boolean {
  return BREAK_WINDOWS.some(
    (window) => startTime < window.end && endTime > window.start,
  );
}

type FlattenedViolation = {
  type: 'hard' | 'soft';
  constraintName: string;
  description: string;
};

function flattenViolations(result: {
  hardViolations: Array<{ constraintName: string; description: string }>;
  softViolations: Array<{ constraintName: string; description: string }>;
}): FlattenedViolation[] {
  return [
    ...result.hardViolations.map((v) => ({
      type: 'hard' as const,
      constraintName: v.constraintName,
      description: v.description,
    })),
    ...result.softViolations.map((v) => ({
      type: 'soft' as const,
      constraintName: v.constraintName,
      description: v.description,
    })),
  ];
}

function buildCountMap(items: FlattenedViolation[]) {
  const map = new Map<string, number>();
  for (const item of items) {
    const key = `${item.type}|${item.constraintName}|${item.description}`;
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

function diffCountMap(source: Map<string, number>, target: Map<string, number>) {
  const result: Array<{ key: string; count: number }> = [];
  for (const [key, count] of source.entries()) {
    const diff = count - (target.get(key) ?? 0);
    if (diff > 0) {
      result.push({ key, count: diff });
    }
  }
  return result.sort((a, b) => b.count - a.count);
}

function mapViolationDiff(
  items: Array<{ key: string; count: number }>,
  type: 'hard' | 'soft',
) {
  const mapped: Array<{
    type: 'hard' | 'soft';
    constraintName: string;
    description: string;
    count: number;
  }> = [];

  for (const item of items) {
    const [itemType, constraintName, description] = item.key.split('|');
    if (itemType !== type) continue;
    mapped.push({
      type,
      constraintName,
      description,
      count: item.count,
    });
  }

  return mapped;
}

@Injectable()
export class ScheduleService {
  constructor(private readonly activityLogService: ActivityLogService) {}

  /**
   * Get all schedule entries with optional filters
   */
  async findAll(filters?: ScheduleFiltersDto) {
    const where: Prisma.ScheduleEntryWhereInput = {};

    if (filters?.courseId) {
      where.courseId = filters.courseId;
    }
    if (filters?.lecturerId) {
      where.lecturerId = filters.lecturerId;
    }
    if (filters?.roomId) {
      where.roomId = filters.roomId;
    }
    if (filters?.day) {
      where.day = filters.day;
    }
    if (filters?.optimizationId) {
      where.optimizationId = filters.optimizationId;
    }
    if (filters?.isOptimized !== undefined) {
      where.isOptimized = filters.isOptimized;
    }

    const entries = await prisma.scheduleEntry.findMany({
      where,
      include: {
        course: {
          include: {
            prodi: true,
            lecturers: {
              include: {
                lecturer: {
                  select: {
                    id: true,
                    code: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
        lecturer: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
        room: {
          select: {
            id: true,
            code: true,
            name: true,
            capacity: true,
          },
        },
        optimization: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
      },
      orderBy: [{ day: 'asc' }, { startSlot: 'asc' }],
    });

    // Add timeSlot field to each entry using stored values or fallback to calculation
    return entries.map((entry) => {
      const startTime = entry.startTime || slotToTime(entry.startSlot);
      const endTime = entry.endTime || calculateEndTimeWithBreaks(startTime, entry.duration);

      return {
        ...entry,
        timeSlot: {
          period: entry.startSlot,
          day: dayToReadable(entry.day),
          startTime,
          endTime,
        },
      };
    });
  }

  /**
   * Get schedule entry by ID
   */
  async findOne(id: string) {
    const schedule = await prisma.scheduleEntry.findUnique({
      where: { id },
      include: {
        course: {
          include: {
            prodi: true,
            lecturers: {
              include: {
                lecturer: true,
              },
            },
          },
        },
        lecturer: true,
        room: true,
        optimization: true,
      },
    });

    if (!schedule) {
      throw new NotFoundException(`Schedule entry with ID ${id} not found`);
    }

    // Add timeSlot field using stored values or fallback to calculation
    const startTime = schedule.startTime || slotToTime(schedule.startSlot);
    const endTime = schedule.endTime || calculateEndTimeWithBreaks(startTime, schedule.duration);

    return {
      ...schedule,
      timeSlot: {
        period: schedule.startSlot,
        day: dayToReadable(schedule.day),
        startTime,
        endTime,
      },
    };
  }

  /**
   * Get schedules by course ID
   */
  async findByCourse(courseId: string) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found`);
    }

    const entries = await prisma.scheduleEntry.findMany({
      where: { courseId },
      include: {
        lecturer: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
        room: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
      orderBy: [{ day: 'asc' }, { startSlot: 'asc' }],
    });

    // Add timeSlot field to each entry
    return entries.map((entry) => {
      const startTime = slotToTime(entry.startSlot);
      const endTime = calculateEndTimeWithBreaks(startTime, entry.duration);

      return {
        ...entry,
        timeSlot: {
          period: entry.startSlot,
          day: dayToReadable(entry.day),
          startTime: entry.startTime || slotToTime(entry.startSlot),
          endTime:
            entry.endTime ||
            calculateEndTimeWithBreaks(
              entry.startTime || slotToTime(entry.startSlot),
              entry.duration,
            ),
        },
      };
    });
  }

  /**
   * Get schedules by lecturer ID
   */
  async findByLecturer(lecturerId: string) {
    const lecturer = await prisma.lecturer.findUnique({
      where: { id: lecturerId },
      select: { id: true },
    });

    if (!lecturer) {
      throw new NotFoundException(`Lecturer with ID ${lecturerId} not found`);
    }

    return prisma.scheduleEntry.findMany({
      where: { lecturerId },
      include: {
        course: {
          select: {
            id: true,
            code: true,
            name: true,
            kelas: true,
            prodi: {
              select: {
                name: true,
              },
            },
          },
        },
        room: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
      orderBy: [{ day: 'asc' }, { startSlot: 'asc' }],
    });
  }

  /**
   * Get schedules by room ID
   */
  async findByRoom(roomId: string) {
    const room = await prisma.room.findUnique({
      where: { id: roomId },
      select: { id: true },
    });

    if (!room) {
      throw new NotFoundException(`Room with ID ${roomId} not found`);
    }

    return prisma.scheduleEntry.findMany({
      where: { roomId },
      include: {
        course: {
          select: {
            id: true,
            code: true,
            name: true,
            kelas: true,
            prodi: {
              select: {
                name: true,
              },
            },
          },
        },
        lecturer: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
      orderBy: [{ day: 'asc' }, { startSlot: 'asc' }],
    });
  }

  /**
   * Create new schedule entry
   */
  async create(
    data: CreateScheduleDto,
    actor?: { userId?: string | null; actorName?: string | null },
  ) {
    // Validate course, lecturer, and room exist
    await this.validateEntities(data);

    // Check for conflicts
    const conflicts = await this.checkConflicts({
      ...data,
    });

    if (conflicts.hasConflict) {
      throw new ConflictException({
        message: 'Schedule conflicts detected',
        conflicts: conflicts.conflicts,
      });
    }

    const created = await prisma.scheduleEntry.create({
      data: {
        courseId: data.courseId,
        lecturerId: data.lecturerId,
        roomId: data.roomId,
        day: data.day,
        startSlot: data.startSlot,
        duration: data.duration,
        isOptimized: data.isOptimized ?? false,
        isManualEdit: data.isManualEdit ?? true,
        optimizationId: data.optimizationId,
      },
      include: {
        course: {
          include: {
            prodi: true,
          },
        },
        lecturer: true,
        room: true,
      },
    });

    await this.logScheduleActivity(
      ActivityType.SCHEDULE_CREATED,
      'create',
      created,
      actor,
    );

    return created;
  }

  /**
   * Update schedule entry
   */
  async update(
    id: string,
    data: UpdateScheduleDto,
    actor?: { userId?: string | null; actorName?: string | null },
  ) {
    const existing = await this.findOne(id);

    // Validate entities if provided
    if (data.courseId || data.lecturerId || data.roomId) {
      await this.validateEntities({
        courseId: data.courseId ?? existing.courseId,
        lecturerId: data.lecturerId ?? existing.lecturerId,
        roomId: data.roomId ?? existing.roomId,
      });
    }

    // Check for conflicts if time/room/lecturer changed
    if (
      data.day ||
      data.startSlot ||
      data.duration ||
      data.lecturerId ||
      data.roomId
    ) {
      const conflicts = await this.checkConflicts({
        courseId: data.courseId ?? existing.courseId,
        lecturerId: data.lecturerId ?? existing.lecturerId,
        roomId: data.roomId ?? existing.roomId,
        day: data.day ?? existing.day,
        startSlot: data.startSlot ?? existing.startSlot,
        duration: data.duration ?? existing.duration,
        excludeId: id,
      });

      if (conflicts.hasConflict) {
        throw new ConflictException({
          message: 'Schedule conflicts detected',
          conflicts: conflicts.conflicts,
        });
      }
    }

    const nextStartSlot = data.startSlot ?? existing.startSlot;
    const nextDuration = data.duration ?? existing.duration;
    const nextStartTime = slotToTime(nextStartSlot);
    const nextEndTime = calculateEndTimeWithBreaks(nextStartTime, nextDuration);

    const updated = await prisma.scheduleEntry.update({
      where: { id },
      data: {
        ...data,
        startTime: nextStartTime,
        endTime: nextEndTime,
        isManualEdit: true,
      },
      include: {
        course: {
          include: {
            prodi: true,
          },
        },
        lecturer: true,
        room: true,
      },
    });

    await this.logScheduleUpdateActivity(existing, updated, actor);

    return updated;
  }

  /**
   * Delete schedule entry
   */
  async remove(id: string, actor?: { userId?: string | null; actorName?: string | null }) {
    const existing = await this.findOne(id);
    const deleted = await prisma.scheduleEntry.delete({ where: { id } });

    await this.logScheduleActivity(
      ActivityType.SCHEDULE_DELETED,
      'delete',
      existing,
      actor,
    );

    return deleted;
  }

  /**
   * Bulk create schedule entries (for optimization results)
   */
  async bulkCreate(entries: CreateScheduleDto[]) {
    // Validate all entries first
    for (const entry of entries) {
      await this.validateEntities(entry);
    }

    // Create all entries
    const created = await prisma.$transaction(
      entries.map((entry) =>
        prisma.scheduleEntry.create({
          data: {
            courseId: entry.courseId,
            lecturerId: entry.lecturerId,
            roomId: entry.roomId,
            day: entry.day,
            startSlot: entry.startSlot,
            duration: entry.duration,
            isOptimized: entry.isOptimized ?? true,
            isManualEdit: entry.isManualEdit ?? false,
            optimizationId: entry.optimizationId,
          },
          include: {
            course: {
              select: {
                id: true,
                code: true,
                name: true,
                kelas: true,
              },
            },
            lecturer: {
              select: {
                id: true,
                code: true,
                name: true,
              },
            },
            room: {
              select: {
                id: true,
                code: true,
                name: true,
              },
            },
          },
        }),
      ),
    );

    return created;
  }

  /**
   * Clear all optimized schedules (before applying new optimization)
   */
  async clearOptimizedSchedules(
    optimizationId?: string,
    actor?: { userId?: string | null; actorName?: string | null },
  ) {
    const where: Prisma.ScheduleEntryWhereInput = {
      isOptimized: true,
    };

    if (optimizationId) {
      where.optimizationId = optimizationId;
    }

    const deleted = await prisma.scheduleEntry.deleteMany({ where });
    const optimization = optimizationId
      ? await prisma.optimizationResult.findUnique({
          where: { id: optimizationId },
          select: { id: true, name: true },
        })
      : null;

    await this.activityLogService.logActivity(
      actor?.userId ?? null,
      ActivityType.SCHEDULES_CLEARED,
      optimization
        ? `Optimized schedules cleared for ${optimization.name}`
        : 'Optimized schedules cleared',
      {
        entityType: 'schedule',
        entityId: optimization?.id,
        entityLabel: optimization?.name ?? 'Optimized schedules',
        action: 'clear',
        actorName: actor?.actorName ?? null,
        details: {
          optimizationId: optimization?.id ?? optimizationId ?? null,
          optimizationName: optimization?.name ?? null,
          deletedCount: deleted.count,
        },
      },
    );

    return deleted;
  }

  async validateWithWorker(dto: ValidateScheduleWithWorkerDto) {
    const [baselineEntries, courses, rooms, lecturers] = await Promise.all([
      prisma.scheduleEntry.findMany({
        where: { optimizationId: dto.optimizationId },
        select: {
          id: true,
          courseId: true,
          lecturerId: true,
          roomId: true,
          day: true,
          startSlot: true,
          duration: true,
          startTime: true,
          endTime: true,
        },
      }),
      prisma.course.findMany({
        include: {
          prodi: { select: { name: true } },
          lecturers: {
            include: {
              lecturer: { select: { code: true } },
            },
          },
        },
      }),
      prisma.room.findMany({
        select: { id: true, code: true, name: true, type: true, capacity: true },
      }),
      prisma.lecturer.findMany({
        include: {
          prodi: { select: { code: true } },
          researchDays: { select: { day: true } },
          preferredTimes: { select: { day: true, startSlot: true, endSlot: true } },
        },
      }),
    ]);

    const simulated = new Map(
      baselineEntries.map((entry) => [entry.id, { ...entry }]),
    );

    let createCounter = 0;
    for (const change of dto.changes) {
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
        simulated.set(change.scheduleId, {
          ...existing,
          ...this.pickChangeData(change.data),
          ...(change.data.startSlot !== undefined || change.data.duration !== undefined
            ? {
                startTime: slotToTime(change.data.startSlot ?? existing.startSlot),
                endTime: calculateEndTimeWithBreaks(
                  slotToTime(change.data.startSlot ?? existing.startSlot),
                  change.data.duration ?? existing.duration,
                ),
              }
            : {}),
        });
        continue;
      }

      if (!change.data) {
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
        if (change.data[field] === undefined || change.data[field] === null) {
          throw new BadRequestException(
            `${field} is required for create action`,
          );
        }
      }

      const syntheticId = `draft-create-${createCounter++}`;
      simulated.set(syntheticId, {
        id: syntheticId,
        courseId: change.data.courseId as string,
        lecturerId: change.data.lecturerId as string,
        roomId: change.data.roomId as string,
        day: change.data.day as DayOfWeek,
        startSlot: change.data.startSlot as number,
        duration: change.data.duration as number,
        startTime: slotToTime(change.data.startSlot as number),
        endTime: calculateEndTimeWithBreaks(
          slotToTime(change.data.startSlot as number),
          change.data.duration as number,
        ),
      });
    }

    const courseMap = new Map(courses.map((course) => [course.id, course]));
    const roomMap = new Map(rooms.map((room) => [room.id, room]));
    const lecturerMap = new Map(lecturers.map((lecturer) => [lecturer.id, lecturer]));

    const mapToWorkerSchedule = (
      entries: Array<{
        id: string;
        courseId: string;
        lecturerId: string;
        roomId: string;
        day: DayOfWeek;
        startSlot: number;
        duration: number;
        startTime?: string | null;
        endTime?: string | null;
      }>,
    ) =>
      entries.map((entry) => {
        const course = courseMap.get(entry.courseId);
        const room = roomMap.get(entry.roomId);
        const selectedLecturer = lecturerMap.get(entry.lecturerId);

      if (!course) {
        throw new NotFoundException(`Course ${entry.courseId} not found`);
      }
      if (!room) {
        throw new NotFoundException(`Room ${entry.roomId} not found`);
      }
      if (!selectedLecturer) {
        throw new NotFoundException(`Lecturer ${entry.lecturerId} not found`);
      }

      const startTime = entry.startTime || slotToTime(entry.startSlot);
      const endTime = entry.endTime || calculateEndTimeWithBreaks(startTime, entry.duration);
      const lecturersForClass =
        course.lecturers.length > 0
          ? course.lecturers.map((it) => it.lecturer.code)
          : [selectedLecturer.code];

        return {
          classId: course.code,
          className: course.name,
          class: course.kelas,
          prodi: course.prodi.name,
          lecturers: lecturersForClass,
          room: room.code,
          timeSlot: {
            day: dayEnumToEnglish(entry.day),
            startTime,
            endTime,
            period: entry.startSlot,
          },
          sks: course.sks,
          needsLab: course.shouldOnTheLab,
          participants: course.peserta,
          classType: course.classType === 'SORE' ? 'sore' : 'pagi',
          prayerTimeAdded: hasPrayerOverlap(startTime, endTime) ? 1 : 0,
          isOverflowToLab: false,
        };
      });

    const commonState = {
      availableTimeSlots: this.generateWorkerTimeSlots(),
      rooms: rooms.map((room) => ({
        Code: room.code,
        Name: room.name,
        Type: room.type,
        Capacity: room.capacity,
      })),
      lecturers: lecturers.map((lecturer) => ({
        'Prodi Code': lecturer.prodi?.code || '',
        Code: lecturer.code,
        Name: lecturer.name,
        Prefered_Time: this.buildPreferredTimeFromRanges(lecturer.preferredTimes),
        Research_Day: this.buildResearchDayFromList(lecturer.researchDays),
        Transit_Time: lecturer.transitTime ?? 10,
        Max_Daily_Periods: lecturer.maxDailyPeriods ?? 6,
        Prefered_Room: lecturer.preferredRoom ?? '',
      })),
    };

    const baselineState = {
      schedule: mapToWorkerSchedule(
        baselineEntries as Array<{
          id: string;
          courseId: string;
          lecturerId: string;
          roomId: string;
          day: DayOfWeek;
          startSlot: number;
          duration: number;
          startTime?: string | null;
          endTime?: string | null;
        }>,
      ),
      ...commonState,
    };

    const workerState = {
      schedule: mapToWorkerSchedule(
        Array.from(simulated.values()) as Array<{
          id: string;
          courseId: string;
          lecturerId: string;
          roomId: string;
          day: DayOfWeek;
          startSlot: number;
          duration: number;
          startTime?: string | null;
          endTime?: string | null;
        }>,
      ),
      ...commonState,
    };

    const checker = new ConstraintChecker();
    const baselineResult = checker.check(baselineState as any);
    const result = checker.check(workerState as any);

    const baselineViolations = flattenViolations(baselineResult);
    const simulatedViolations = flattenViolations(result);
    const baselineMap = buildCountMap(baselineViolations);
    const simulatedMap = buildCountMap(simulatedViolations);
    const addedViolations = diffCountMap(simulatedMap, baselineMap);
    const removedViolations = diffCountMap(baselineMap, simulatedMap);

    const addedHardViolations = mapViolationDiff(addedViolations, 'hard');
    const addedSoftViolations = mapViolationDiff(addedViolations, 'soft');
    const removedHardViolations = mapViolationDiff(removedViolations, 'hard');
    const removedSoftViolations = mapViolationDiff(removedViolations, 'soft');

    return {
      canSave: addedHardViolations.length === 0,
      baselineSummary: {
        hardViolationCount: baselineResult.hardViolations.length,
        softViolationCount: baselineResult.softViolations.length,
        score: baselineResult.score,
      },
      summary: {
        hardViolationCount: result.hardViolations.length,
        softViolationCount: result.softViolations.length,
        score: result.score,
      },
      diff: {
        hardViolationDelta:
          result.hardViolations.length - baselineResult.hardViolations.length,
        softViolationDelta:
          result.softViolations.length - baselineResult.softViolations.length,
        scoreDelta: result.score - baselineResult.score,
        addedHardViolations,
        addedSoftViolations,
        removedHardViolations,
        removedSoftViolations,
      },
      ...result,
    };
  }

  async bulkSaveWithWorker(
    dto: ValidateScheduleWithWorkerDto,
    actor?: { userId?: string | null; actorName?: string | null },
  ) {
    const validation = await this.validateWithWorker(dto);

    if (!validation.canSave) {
      throw new ConflictException({
        message:
          'Hard constraint violations detected. Resolve conflicts before saving.',
        validation,
      });
    }

    const beforeEntries = await prisma.scheduleEntry.findMany({
      where: { optimizationId: dto.optimizationId },
      include: {
        course: { select: { code: true, name: true, kelas: true } },
        room: { select: { code: true, name: true } },
      },
    });

    await prisma.$transaction(async (tx) => {
      for (const change of dto.changes) {
        if (change.action === 'delete') {
          if (!change.scheduleId) {
            throw new BadRequestException(
              'scheduleId is required for delete action',
            );
          }

          const existing = await tx.scheduleEntry.findFirst({
            where: {
              id: change.scheduleId,
              optimizationId: dto.optimizationId,
            },
            select: { id: true },
          });

          if (!existing) {
            throw new NotFoundException(
              `Schedule entry ${change.scheduleId} not found in optimization scope`,
            );
          }

          await tx.scheduleEntry.delete({ where: { id: change.scheduleId } });
          continue;
        }

        if (change.action === 'update') {
          if (!change.scheduleId || !change.data) {
            throw new BadRequestException(
              'scheduleId and data are required for update action',
            );
          }

          const existing = await tx.scheduleEntry.findFirst({
            where: {
              id: change.scheduleId,
              optimizationId: dto.optimizationId,
            },
          });

          if (!existing) {
            throw new NotFoundException(
              `Schedule entry ${change.scheduleId} not found in optimization scope`,
            );
          }

          const patch = this.pickChangeData(change.data);
          if (Object.keys(patch).length === 0) {
            continue;
          }

          const nextStartSlot = patch.startSlot ?? existing.startSlot;
          const nextDuration = patch.duration ?? existing.duration;
          const nextStartTime = slotToTime(nextStartSlot);
          const nextEndTime = calculateEndTimeWithBreaks(nextStartTime, nextDuration);

          await tx.scheduleEntry.update({
            where: { id: change.scheduleId },
            data: {
              ...patch,
              startTime: nextStartTime,
              endTime: nextEndTime,
              isManualEdit: true,
            },
          });
          continue;
        }

        if (!change.data) {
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
          if (change.data[field] === undefined || change.data[field] === null) {
            throw new BadRequestException(
              `${field} is required for create action`,
            );
          }
        }

        await tx.scheduleEntry.create({
          data: {
            courseId: change.data.courseId as string,
            lecturerId: change.data.lecturerId as string,
            roomId: change.data.roomId as string,
            day: change.data.day as DayOfWeek,
            startSlot: change.data.startSlot as number,
            duration: change.data.duration as number,
            startTime: slotToTime(change.data.startSlot as number),
            endTime: calculateEndTimeWithBreaks(
              slotToTime(change.data.startSlot as number),
              change.data.duration as number,
            ),
            optimizationId: dto.optimizationId,
            isOptimized: true,
            isManualEdit: true,
          },
        });
      }
    });

    const optimization = await prisma.optimizationResult.findUnique({
      where: { id: dto.optimizationId },
      select: { id: true, name: true },
    });
    const changes = dto.changes.map((change) => {
      if (change.action === 'delete') {
        const previous = beforeEntries.find((entry) => entry.id === change.scheduleId);
        return {
          action: 'delete',
          scheduleId: change.scheduleId,
          label: previous
            ? buildScheduleLabel({
                courseLabel: `${previous.course.code} ${previous.course.name} (${previous.course.kelas})`,
                roomLabel: buildRoomLabel(previous.room),
                day: previous.day,
                startSlot: previous.startSlot,
                duration: previous.duration,
              })
            : change.scheduleId,
        };
      }

      if (change.action === 'create') {
        return {
          action: 'create',
          scheduleId: null,
          label: `${change.data?.courseId ?? '-'} -> ${change.data?.roomId ?? '-'} ${change.data?.day ?? '-'} ${scheduleTimeRange(change.data?.startSlot, change.data?.duration)}`,
        };
      }

      const previous = beforeEntries.find((entry) => entry.id === change.scheduleId);
      const nextDay = change.data?.day ?? previous?.day;
      const nextStartSlot = change.data?.startSlot ?? previous?.startSlot;
      const nextDuration = change.data?.duration ?? previous?.duration;
      const nextRoomId = change.data?.roomId ?? previous?.roomId;
      const movementChanged =
        previous &&
        (nextDay !== previous.day ||
          nextStartSlot !== previous.startSlot ||
          nextRoomId !== previous.roomId);

      return {
        action: movementChanged ? 'move' : 'update',
        scheduleId: change.scheduleId,
        label: previous
          ? buildScheduleLabel({
              courseLabel: `${previous.course.code} ${previous.course.name} (${previous.course.kelas})`,
              roomLabel: buildRoomLabel(previous.room),
              day: nextDay,
              startSlot: nextStartSlot,
              duration: nextDuration,
            })
          : change.scheduleId,
      };
    });

    const summary = changes.reduce(
      (acc, change) => {
        acc[change.action] = (acc[change.action] ?? 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );
    const summaryParts = [
      summary.move ? `${summary.move} moved` : null,
      summary.update ? `${summary.update} updated` : null,
      summary.delete ? `${summary.delete} deleted` : null,
      summary.create ? `${summary.create} created` : null,
    ].filter(Boolean);

    await this.activityLogService.logActivity(
      actor?.userId ?? null,
      ActivityType.SCHEDULE_BULK_UPDATED,
      `Optimization schedule updated: ${optimization?.name ?? dto.optimizationId} (${summaryParts.join(', ') || 'no changes'})`,
      {
        entityType: 'schedule',
        entityId: optimization?.id ?? dto.optimizationId,
        entityLabel: optimization?.name ?? dto.optimizationId,
        action: 'bulk-save',
        actorName: actor?.actorName ?? null,
        details: {
          optimizationId: dto.optimizationId,
          optimizationName: optimization?.name ?? null,
          summary,
          changes,
        },
      },
    );

    return {
      message: 'Draft changes saved successfully',
      validation,
      schedules: await this.findAll({ optimizationId: dto.optimizationId }),
    };
  }

  private async logScheduleActivity(
    type: ActivityType,
    action: 'create' | 'delete',
    schedule: any,
    actor?: { userId?: string | null; actorName?: string | null },
  ) {
    const courseLabel = `${schedule.course.code} ${schedule.course.name} (${schedule.course.kelas})`;
    const roomLabel = buildRoomLabel(schedule.room);
    const entityLabel = buildScheduleLabel({
      courseLabel,
      roomLabel,
      day: schedule.day,
      startSlot: schedule.startSlot,
      duration: schedule.duration,
    });

    await this.activityLogService.logActivity(
      actor?.userId ?? null,
      type,
      `Schedule ${action === 'create' ? 'created' : 'deleted'}: ${entityLabel}`,
      {
        entityType: 'schedule',
        entityId: schedule.id,
        entityLabel,
        action,
        actorName: actor?.actorName ?? null,
        details: {
          course: courseLabel,
          room: roomLabel,
          day: dayToReadable(schedule.day),
          time: scheduleTimeRange(schedule.startSlot, schedule.duration),
          optimizationId: schedule.optimizationId ?? null,
        },
      },
    );
  }

  private async logScheduleUpdateActivity(
    before: any,
    after: any,
    actor?: { userId?: string | null; actorName?: string | null },
  ) {
    const beforeRoomLabel = buildRoomLabel(before.room);
    const afterRoomLabel = buildRoomLabel(after.room);
    const courseLabel = `${after.course.code} ${after.course.name} (${after.course.kelas})`;
    const movementChanged =
      before.day !== after.day ||
      before.startSlot !== after.startSlot ||
      before.roomId !== after.roomId;
    const changed = pickChangedFields(
      {
        room: beforeRoomLabel,
        day: dayToReadable(before.day),
        time: scheduleTimeRange(before.startSlot, before.duration),
        lecturerId: before.lecturerId,
        duration: before.duration,
      },
      {
        room: afterRoomLabel,
        day: dayToReadable(after.day),
        time: scheduleTimeRange(after.startSlot, after.duration),
        lecturerId: after.lecturerId,
        duration: after.duration,
      },
      ['room', 'day', 'time', 'lecturerId', 'duration'],
    );
    const entityLabel = buildScheduleLabel({
      courseLabel,
      roomLabel: afterRoomLabel,
      day: after.day,
      startSlot: after.startSlot,
      duration: after.duration,
    });

    await this.activityLogService.logActivity(
      actor?.userId ?? null,
      ActivityType.SCHEDULE_UPDATED,
      `Schedule updated: ${courseLabel}${movementChanged ? ` moved to ${afterRoomLabel} on ${dayToReadable(after.day)} ${scheduleTimeRange(after.startSlot, after.duration)}` : ''}`,
      {
        entityType: 'schedule',
        entityId: after.id,
        entityLabel,
        action: movementChanged ? 'move' : 'update',
        actorName: actor?.actorName ?? null,
        details: {
          course: courseLabel,
          room: afterRoomLabel,
          day: dayToReadable(after.day),
          time: scheduleTimeRange(after.startSlot, after.duration),
        },
        before: isEmptyObject(changed.before) ? undefined : changed.before,
        after: isEmptyObject(changed.after) ? undefined : changed.after,
      },
    );
  }

  /**
   * Check for schedule conflicts
   */
  async checkConflicts(data: CheckConflictDto): Promise<ConflictResultDto> {
    const conflicts: ConflictDetail[] = [];
    const endSlot = data.startSlot + data.duration - 1;

    // Get course info for Prodi conflict check
    const course = await prisma.course.findUnique({
      where: { id: data.courseId },
      include: { prodi: true },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${data.courseId} not found`);
    }

    // Check lecturer conflicts
    const lecturerConflicts = await prisma.scheduleEntry.findMany({
      where: {
        id: data.excludeId ? { not: data.excludeId } : undefined,
        lecturerId: data.lecturerId,
        day: data.day,
        AND: [
          { startSlot: { lte: endSlot } },
          {
            startSlot: {
              gte: data.startSlot,
            },
          },
        ],
      },
      include: {
        course: {
          select: {
            code: true,
            name: true,
            kelas: true,
          },
        },
        room: {
          select: {
            code: true,
            name: true,
          },
        },
      },
    });

    // Filter for actual overlap
    const actualLecturerConflicts = lecturerConflicts.filter((entry) => {
      const entryEndSlot = entry.startSlot + entry.duration - 1;
      return entry.startSlot <= endSlot && entryEndSlot >= data.startSlot;
    });

    if (actualLecturerConflicts.length > 0) {
      conflicts.push(
        ...actualLecturerConflicts.map((entry) => ({
          type: 'LECTURER' as const,
          description: `Lecturer has conflict with ${entry.course.code} - ${entry.course.name} (${entry.course.kelas}) in ${entry.room.code}`,
          conflictingEntry: entry,
        })),
      );
    }

    // Check room conflicts
    const roomConflicts = await prisma.scheduleEntry.findMany({
      where: {
        id: data.excludeId ? { not: data.excludeId } : undefined,
        roomId: data.roomId,
        day: data.day,
        AND: [
          { startSlot: { lte: endSlot } },
          {
            startSlot: {
              gte: data.startSlot,
            },
          },
        ],
      },
      include: {
        course: {
          select: {
            code: true,
            name: true,
            kelas: true,
          },
        },
        lecturer: {
          select: {
            code: true,
            name: true,
          },
        },
      },
    });

    // Filter for actual overlap
    const actualRoomConflicts = roomConflicts.filter((entry) => {
      const entryEndSlot = entry.startSlot + entry.duration - 1;
      return entry.startSlot <= endSlot && entryEndSlot >= data.startSlot;
    });

    if (actualRoomConflicts.length > 0) {
      conflicts.push(
        ...actualRoomConflicts.map((entry) => ({
          type: 'ROOM' as const,
          description: `Room has conflict with ${entry.course.code} - ${entry.course.name} (${entry.course.kelas}) taught by ${entry.lecturer.name}`,
          conflictingEntry: entry,
        })),
      );
    }

    // Check Prodi conflicts (same prodi, same class, different course)
    if (course) {
      const prodiConflicts = await prisma.scheduleEntry.findMany({
        where: {
          id: data.excludeId ? { not: data.excludeId } : undefined,
          day: data.day,
          course: {
            prodiId: course.prodiId,
            kelas: course.kelas,
            id: { not: data.courseId },
          },
          AND: [
            { startSlot: { lte: endSlot } },
            {
              startSlot: {
                gte: data.startSlot,
              },
            },
          ],
        },
        include: {
          course: {
            select: {
              code: true,
              name: true,
              kelas: true,
              prodi: {
                select: {
                  name: true,
                },
              },
            },
          },
          lecturer: {
            select: {
              code: true,
              name: true,
            },
          },
          room: {
            select: {
              code: true,
              name: true,
            },
          },
        },
      });

      // Filter for actual overlap
      const actualProdiConflicts = prodiConflicts.filter((entry) => {
        const entryEndSlot = entry.startSlot + entry.duration - 1;
        return entry.startSlot <= endSlot && entryEndSlot >= data.startSlot;
      });

      if (actualProdiConflicts.length > 0) {
        conflicts.push(
          ...actualProdiConflicts.map((entry) => ({
            type: 'PRODI' as const,
            description: `Prodi ${entry.course.prodi.name} class ${entry.course.kelas} has conflict with ${entry.course.code} - ${entry.course.name}`,
            conflictingEntry: entry,
          })),
        );
      }
    }

    return {
      hasConflict: conflicts.length > 0,
      conflicts,
    };
  }

  private pickChangeData(data: ValidateScheduleChangeDataDto) {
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

  private generateWorkerTimeSlots() {
    const slots: Array<{
      day: string;
      startTime: string;
      endTime: string;
      period: number;
    }> = [];
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    for (const day of days) {
      for (let period = 1; period <= SLOT_TIME_RANGES.length; period++) {
        const startTime = slotToTime(period);
        const endTime = slotToEndTime(period);
        slots.push({ day, startTime, endTime, period });
      }
    }

    return slots;
  }

  private buildResearchDayFromList(days: Array<{ day: DayOfWeek }>) {
    if (days.length === 0) return '';
    return dayEnumToEnglish(days[0].day);
  }

  private buildPreferredTimeFromRanges(
    preferredTimes: Array<{ day: DayOfWeek; startSlot: number; endSlot: number }>,
  ) {
    if (preferredTimes.length === 0) return '';

    return preferredTimes
      .map((item) => {
        const start = this.slotStartToDotTime(item.startSlot);
        const end = this.slotEndToDotTime(item.endSlot);
        const day = dayEnumToEnglish(item.day).toLowerCase();
        return `${start} - ${end} ${day}`;
      })
      .join(', ');
  }

  private slotStartToDotTime(slot: number) {
    const hhmm = slotToTime(slot);
    return hhmm.replace(':', '.');
  }

  private slotEndToDotTime(slot: number) {
    if (slot === 12) {
      return '17.00';
    }

    const end = slotToEndTime(slot);
    return end.replace(':', '.');
  }

  /**
   * Validate that course, lecturer, and room exist
   */
  private async validateEntities(data: {
    courseId: string;
    lecturerId: string;
    roomId: string;
  }) {
    const [course, lecturer, room] = await Promise.all([
      prisma.course.findUnique({
        where: { id: data.courseId },
        select: { id: true },
      }),
      prisma.lecturer.findUnique({
        where: { id: data.lecturerId },
        select: { id: true },
      }),
      prisma.room.findUnique({
        where: { id: data.roomId },
        select: { id: true },
      }),
    ]);

    if (!course) {
      throw new NotFoundException(`Course with ID ${data.courseId} not found`);
    }
    if (!lecturer) {
      throw new NotFoundException(
        `Lecturer with ID ${data.lecturerId} not found`,
      );
    }
    if (!room) {
      throw new NotFoundException(`Room with ID ${data.roomId} not found`);
    }
  }
}
