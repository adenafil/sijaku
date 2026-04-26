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
  scheduleTimeRange,
} from '../common/activity-log.helpers';
import {
  calculateEndTimeWithBreaks,
  dayToReadable,
  slotToTime,
} from '../common/schedule-time';
import {
  buildScheduleInclude,
  buildScheduleOrderBy,
  buildScheduleWhere,
  mapScheduleResponse,
} from './helpers/schedule-query.helper';
import {
  buildScheduleCreatedActivity,
  buildScheduleDeletedActivity,
  buildScheduleUpdatedActivity,
} from './helpers/schedule-activity.helper';
import {
  findLecturerConflicts,
  findProdiConflicts,
  findRoomConflicts,
} from './helpers/schedule-conflict.helper';
import { buildWorkerValidationState } from './helpers/schedule-worker.mapper';
import { ScheduleWorkerEntrySource } from './types/schedule-worker.types';
import {
  buildViolationCountMap,
  diffViolationCountMap,
  flattenViolations,
  mapViolationDiff,
} from './helpers/violation-diff.helper';

@Injectable()
export class ScheduleService {
  constructor(private readonly activityLogService: ActivityLogService) {}

  /**
   * Get all schedule entries with optional filters
   */
  async findAll(filters?: ScheduleFiltersDto) {
    const entries = await prisma.scheduleEntry.findMany({
      where: buildScheduleWhere(filters),
      include: buildScheduleInclude(),
      orderBy: buildScheduleOrderBy(),
    });

    return entries.map(mapScheduleResponse);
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

  /**
   * Simulates schedule edits against the worker constraint checker so draft
   * changes can be validated before mutating optimization schedule entries.
   */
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

    const context = { courses, rooms, lecturers };
    const baselineState = buildWorkerValidationState(
      baselineEntries as ScheduleWorkerEntrySource[],
      context,
    );
    const workerState = buildWorkerValidationState(
      Array.from(simulated.values()) as ScheduleWorkerEntrySource[],
      context,
    );

    const checker = new ConstraintChecker();
    const baselineResult = checker.check(baselineState);
    const result = checker.check(workerState);

    const baselineViolations = flattenViolations(baselineResult);
    const simulatedViolations = flattenViolations(result);
    const baselineMap = buildViolationCountMap(baselineViolations);
    const simulatedMap = buildViolationCountMap(simulatedViolations);
    const addedViolations = diffViolationCountMap(simulatedMap, baselineMap);
    const removedViolations = diffViolationCountMap(baselineMap, simulatedMap);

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

  /**
   * Persists a batch of draft schedule changes only after worker validation
   * confirms the changes do not introduce new hard constraint violations.
   */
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
    schedule: Parameters<typeof buildScheduleCreatedActivity>[0],
    actor?: { userId?: string | null; actorName?: string | null },
  ) {
    const activity =
      action === 'create'
        ? buildScheduleCreatedActivity(schedule, actor)
        : buildScheduleDeletedActivity(schedule, actor);

    await this.activityLogService.logActivity(
      actor?.userId ?? null,
      type,
      activity.description,
      activity.metadata,
    );
  }

  private async logScheduleUpdateActivity(
    before: Parameters<typeof buildScheduleUpdatedActivity>[0],
    after: Parameters<typeof buildScheduleUpdatedActivity>[1],
    actor?: { userId?: string | null; actorName?: string | null },
  ) {
    const activity = buildScheduleUpdatedActivity(before, after, actor);

    await this.activityLogService.logActivity(
      actor?.userId ?? null,
      ActivityType.SCHEDULE_UPDATED,
      activity.description,
      activity.metadata,
    );
  }

  /**
   * Checks lecturer, room, and prodi conflicts using the same overlap behavior
   * as the existing schedule CRUD contract.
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

    conflicts.push(
      ...findLecturerConflicts(lecturerConflicts, data.startSlot, endSlot),
    );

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

    conflicts.push(...findRoomConflicts(roomConflicts, data.startSlot, endSlot));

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

      conflicts.push(...findProdiConflicts(prodiConflicts, data.startSlot, endSlot));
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
