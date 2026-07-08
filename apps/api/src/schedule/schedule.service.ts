import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { prisma } from '@sijaku/database';
import { ActivityType, Prisma } from '@sijaku/database';
import { ConstraintChecker } from '@sijaku/worker';
import {
  CreateScheduleDto,
  UpdateScheduleDto,
  CheckConflictDto,
  ConflictResultDto,
  ConflictDetail,
  ScheduleFiltersDto,
  ValidateScheduleWithWorkerDto,
} from './dto/schedule.dto';
import { ActivityLogService } from '../common/activity-log.service';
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
import {
  applyScheduleValidationChanges,
  assertCreateScheduleChangeData,
  pickScheduleChangeData,
} from './helpers/schedule-validation-change.helper';
import { buildBulkScheduleChangeLog } from './helpers/schedule-bulk-save.helper';
import { validateScheduleEntities } from './helpers/schedule-entity.helper';
import { getOrCreateActiveAcademicVersionId } from '../settings/settings-version.helper';
import { getCourseProgramStudis } from '../common/helpers/course-program-studi.helper';

@Injectable()
export class ScheduleService {
  constructor(private readonly activityLogService: ActivityLogService) {}

  /**
   * Get all schedule entries with optional filters
   */
  async findAll(filters?: ScheduleFiltersDto) {
    const versionId = filters?.optimizationId
      ? ((await prisma.optimizationResult.findUnique({
          where: { id: filters.optimizationId },
          select: { versionId: true },
        }))?.versionId ?? await getOrCreateActiveAcademicVersionId())
      : await getOrCreateActiveAcademicVersionId();

    const entries = await prisma.scheduleEntry.findMany({
      where: buildScheduleWhere(versionId, filters),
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
            courseClasses: {
              include: {
                prodi: true,
              },
            },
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
            courseClasses: {
              select: {
                className: true,
                prodi: {
                  select: {
                    name: true,
                  },
                },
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
            courseClasses: {
              select: {
                className: true,
                prodi: {
                  select: {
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
    const versionId = await getOrCreateActiveAcademicVersionId();

    // Validate course, lecturer, and room exist
    await validateScheduleEntities(prisma, data);

    // Check for conflicts
    const conflicts = await this.checkConflictsForVersion(versionId, {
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
        versionId,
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
            courseClasses: {
              include: {
                prodi: true,
              },
            },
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
      await validateScheduleEntities(prisma, {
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
      const conflicts = await this.checkConflictsForVersion(existing.versionId, {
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
            courseClasses: {
              include: {
                prodi: true,
              },
            },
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
    const versionId = await getOrCreateActiveAcademicVersionId();

    // Validate all entries first
    for (const entry of entries) {
      await validateScheduleEntities(prisma, entry);
    }

    // Create all entries
    const created = await prisma.$transaction(
      entries.map((entry) =>
        prisma.scheduleEntry.create({
          data: {
            versionId,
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
    const versionId = optimizationId
      ? ((await prisma.optimizationResult.findUnique({
          where: { id: optimizationId },
          select: { versionId: true },
        }))?.versionId ?? await getOrCreateActiveAcademicVersionId())
      : await getOrCreateActiveAcademicVersionId();
    const where: Prisma.ScheduleEntryWhereInput = {
      versionId,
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
    const optimization = await prisma.optimizationResult.findUnique({
      where: { id: dto.optimizationId },
      select: { versionId: true },
    });

    if (!optimization) {
      throw new NotFoundException(
        `Optimization result with ID ${dto.optimizationId} not found`,
      );
    }

    const [baselineEntries, courses, rooms, lecturers] = await Promise.all([
      prisma.scheduleEntry.findMany({
        where: { optimizationId: dto.optimizationId, versionId: optimization.versionId },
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
        where: { versionId: optimization.versionId },
        include: {
          courseClasses: {
            include: {
              prodi: { select: { name: true, code: true } },
            },
          },
          lecturers: {
            include: {
              lecturer: { select: { code: true } },
            },
          },
        },
      }),
      prisma.room.findMany({
        where: { versionId: optimization.versionId },
        select: { id: true, code: true, name: true, location: true, type: true, capacity: true },
      }),
      prisma.lecturer.findMany({
        where: { versionId: optimization.versionId },
        include: {
          prodi: { select: { code: true } },
          unavailabilities: {
            select: { day: true, startSlot: true, endSlot: true },
          },
        },
      }),
    ]);

    const simulatedEntries = applyScheduleValidationChanges(
      baselineEntries,
      dto.changes,
    );

    const context = { courses, rooms, lecturers };
    const baselineState = buildWorkerValidationState(
      baselineEntries as ScheduleWorkerEntrySource[],
      context,
    );
    const workerState = buildWorkerValidationState(
      simulatedEntries as ScheduleWorkerEntrySource[],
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
    const optimizationScope = await prisma.optimizationResult.findUnique({
      where: { id: dto.optimizationId },
      select: { id: true, name: true, versionId: true },
    });

    if (!optimizationScope) {
      throw new NotFoundException(
        `Optimization result with ID ${dto.optimizationId} not found`,
      );
    }

    if (!validation.canSave) {
      throw new ConflictException({
        message:
          'Hard constraint violations detected. Resolve conflicts before saving.',
        validation,
      });
    }

    const beforeEntries = await prisma.scheduleEntry.findMany({
      where: { optimizationId: dto.optimizationId, versionId: optimizationScope.versionId },
      include: {
        course: { select: { code: true, name: true, kelas: true } },
        room: { select: { code: true, name: true } },
      },
    });

    await prisma.$transaction(async (tx) => {
      const resolvedIssueScheduleIds = new Set<string>();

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
              versionId: optimizationScope.versionId,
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
              versionId: optimizationScope.versionId,
            },
          });

          if (!existing) {
            throw new NotFoundException(
              `Schedule entry ${change.scheduleId} not found in optimization scope`,
            );
          }

          const patch = pickScheduleChangeData(change.data);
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

        assertCreateScheduleChangeData(change.data);

        const created = await tx.scheduleEntry.create({
          data: {
            versionId: optimizationScope.versionId,
            courseId: change.data.courseId,
            lecturerId: change.data.lecturerId,
            roomId: change.data.roomId,
            day: change.data.day,
            startSlot: change.data.startSlot,
            duration: change.data.duration,
            startTime: slotToTime(change.data.startSlot),
            endTime: calculateEndTimeWithBreaks(
              slotToTime(change.data.startSlot),
              change.data.duration,
            ),
            optimizationId: dto.optimizationId,
            isOptimized: true,
            isManualEdit: true,
          },
        });
        if (change.data.repairIssueId) {
          resolvedIssueScheduleIds.add(`${change.data.repairIssueId}:${created.id}`);
        }
      }

      const explicitIssueIds = dto.resolvedPlacementIssueIds ?? [];
      if (explicitIssueIds.length > 0 || resolvedIssueScheduleIds.size > 0) {
        const resolvedAt = new Date();
        for (const encoded of resolvedIssueScheduleIds) {
          const [issueId, scheduleEntryId] = encoded.split(':');
          if (!issueId || !scheduleEntryId) continue;
          await tx.optimizationPlacementIssue.updateMany({
            where: {
              id: issueId,
              optimizationId: dto.optimizationId,
              resolvedAt: null,
            },
            data: {
              resolvedAt,
              resolvedBy: actor?.userId ?? null,
              resolvedScheduleEntryId: scheduleEntryId,
            },
          });
        }

        const issueIdsWithoutCreatedSchedule = explicitIssueIds.filter(
          (issueId) =>
            !Array.from(resolvedIssueScheduleIds).some((encoded) =>
              encoded.startsWith(`${issueId}:`),
            ),
        );
        if (issueIdsWithoutCreatedSchedule.length > 0) {
          await tx.optimizationPlacementIssue.updateMany({
            where: {
              id: { in: issueIdsWithoutCreatedSchedule },
              optimizationId: dto.optimizationId,
              resolvedAt: null,
            },
            data: {
              resolvedAt,
              resolvedBy: actor?.userId ?? null,
            },
          });
        }
      }
    });

    const optimization = await prisma.optimizationResult.findUnique({
      where: { id: dto.optimizationId },
      select: { id: true, name: true },
    });
    const { changes, summary, summaryParts } = buildBulkScheduleChangeLog(
      dto,
      beforeEntries,
    );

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
    const versionId = await getOrCreateActiveAcademicVersionId();
    return this.checkConflictsForVersion(versionId, data);
  }

  private async checkConflictsForVersion(
    versionId: string,
    data: CheckConflictDto & { versionId?: string },
  ): Promise<ConflictResultDto> {
    const conflicts: ConflictDetail[] = [];
    const endSlot = data.startSlot + data.duration - 1;

    // Get course info for Prodi conflict check
    const course = await prisma.course.findUnique({
      where: { id: data.courseId },
      include: {
        courseClasses: {
          include: {
            prodi: true,
          },
        },
      } as any,
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${data.courseId} not found`);
    }

    // Check lecturer conflicts
    const lecturerConflicts = await prisma.scheduleEntry.findMany({
      where: {
        id: data.excludeId ? { not: data.excludeId } : undefined,
        versionId,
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
        versionId,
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
      const courseClassNames = new Set((course as any).courseClasses.map((item: any) => item.className));
      const courseProdiIds = new Set((course as any).courseClasses.map((item: any) => item.prodiId));

      const prodiConflicts = await prisma.scheduleEntry.findMany({
        where: {
          id: data.excludeId ? { not: data.excludeId } : undefined,
          versionId,
          day: data.day,
          courseId: { not: data.courseId },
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
              courseClasses: {
                select: {
                  className: true,
                  prodiId: true,
                  prodi: {
                    select: {
                      name: true,
                    },
                  },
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

      const filteredProdiConflicts = prodiConflicts
        .filter((entry) => {
          const classes = (entry.course as any).courseClasses ?? [];
          return classes.some(
            (item: any) => courseClassNames.has(item.className) && courseProdiIds.has(item.prodiId),
          );
        })
        .map((entry) => ({
          ...entry,
          course: {
            ...entry.course,
            programStudis: getCourseProgramStudis(entry.course),
          },
        }));

      conflicts.push(...findProdiConflicts(filteredProdiConflicts as any, data.startSlot, endSlot));
    }

    return {
      hasConflict: conflicts.length > 0,
      conflicts,
    };
  }

}
