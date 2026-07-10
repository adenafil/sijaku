import { Injectable } from '@nestjs/common';
import { prisma } from '@sijaku/database';
import { ActivityType, OptimizationStatus } from '@sijaku/database';
import {
  DashboardStatsDto,
  DashboardOptimizationProgressDto,
  RoomUtilizationDto,
  WeeklyDistributionDto,
  RecentActivityDto,
} from './dto/dashboard.dto';
import { SettingsService } from '../settings/settings.service';
import { ActivityLogService } from '../common/activity-log.service';
import { activityTypeToEntityType } from '../common/activity-log.helpers';
import {
  calculateEndTimeWithBreaks,
  SLOT_TIME_RANGES,
  slotToTime,
  timeToMinutes,
} from '../common/schedule-time';

@Injectable()
export class DashboardService {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  private async resolveActiveVersionId(): Promise<string> {
    if (typeof this.settingsService.getActiveVersionId === 'function') {
      return this.settingsService.getActiveVersionId();
    }

    const generalSettings = await this.settingsService.getGeneralSettings();
    return generalSettings.activeVersionId ?? 'version-default';
  }

  private async getLatestCompletedOptimization(versionId: string) {
    return prisma.optimizationResult.findFirst({
      where: { versionId, status: OptimizationStatus.COMPLETED },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        versionId: true,
      },
    });
  }

  /**
   * Get aggregated dashboard statistics
   */
  async getStats(): Promise<DashboardStatsDto> {
    const versionId = await this.resolveActiveVersionId();

    // Get counts from database
    const [
      totalCourses,
      totalLecturers,
      totalRooms,
      latestOptimization,
      generalSettings,
    ] = await Promise.all([
      prisma.course.count({ where: { versionId } }),
      prisma.lecturer.count({ where: { versionId } }),
      prisma.room.count({ where: { versionId } }),
      prisma.optimizationResult.findFirst({
        where: { versionId, status: OptimizationStatus.COMPLETED },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          createdAt: true,
          finalCost: true,
          hardViolations: true,
          softViolations: true,
        },
      }),
      this.settingsService.getGeneralSettings(),
    ]);

    const scheduledSessions = latestOptimization
      ? await prisma.scheduleEntry.count({
          where: { versionId, optimizationId: latestOptimization.id },
        })
      : 0;

    const latestBestCost = latestOptimization?.finalCost
      ? Number(latestOptimization.finalCost)
      : undefined;
    const latestHardViolations =
      latestOptimization?.hardViolations ?? undefined;
    const latestSoftViolations =
      latestOptimization?.softViolations ?? undefined;
    const latestTotalViolations = latestOptimization
      ? (latestOptimization.hardViolations ?? 0) +
        (latestOptimization.softViolations ?? 0)
      : undefined;

    return {
      totalCourses,
      totalLecturers,
      totalRooms,
      scheduledSessions,
      latestBestCost,
      latestHardViolations,
      latestSoftViolations,
      latestTotalViolations,
      latestOptimizationName: latestOptimization?.name,
      latestOptimizationCreatedAt: latestOptimization?.createdAt,
      semester: generalSettings.semesterLabel,
    };
  }

  /**
   * Get room utilization data
   */
  async getRoomUtilization(): Promise<RoomUtilizationDto> {
    const versionId = await this.resolveActiveVersionId();
    const [latestOptimization, rooms] = await Promise.all([
      this.getLatestCompletedOptimization(versionId),
      prisma.room.findMany({
        where: { versionId },
        select: {
          id: true,
          code: true,
          name: true,
        },
      }),
    ]);

    const schedules = latestOptimization
      ? await prisma.scheduleEntry.findMany({
          where: {
            versionId,
            optimizationId: latestOptimization.id,
          },
          select: {
            roomId: true,
            startSlot: true,
            duration: true,
            startTime: true,
            endTime: true,
          },
        })
      : [];

    const scheduledMinutesByRoom = new Map<string, number>();

    schedules.forEach((entry) => {
      const startTime = entry.startTime || slotToTime(entry.startSlot);
      const endTime =
        entry.endTime || calculateEndTimeWithBreaks(startTime, entry.duration);
      const scheduledMinutes = Math.max(
        0,
        timeToMinutes(endTime) - timeToMinutes(startTime),
      );

      scheduledMinutesByRoom.set(
        entry.roomId,
        (scheduledMinutesByRoom.get(entry.roomId) ?? 0) + scheduledMinutes,
      );
    });

    const totalAvailableMinutes = this.getTotalAvailableMinutesPerWeek();
    const totalAvailableHours = this.roundHours(totalAvailableMinutes / 60);

    if (!latestOptimization) {
      return {
        averageUtilization: 0,
        rooms: rooms.map((room) => ({
          id: room.id,
          code: room.code,
          name: room.name,
          utilizationPercentage: 0,
          scheduledHours: 0,
          totalHours: totalAvailableHours,
        })),
      };
    }

    const roomUtilizations = rooms.map((room) => {
      const scheduledHours = this.roundHours(
        (scheduledMinutesByRoom.get(room.id) ?? 0) / 60,
      );
      const utilizationPercentage = Math.round(
        (scheduledHours / totalAvailableHours) * 100,
      );

      return {
        id: room.id,
        code: room.code,
        name: room.name,
        utilizationPercentage,
        scheduledHours,
        totalHours: totalAvailableHours,
      };
    });

    // Calculate average
    const averageUtilization =
      roomUtilizations.length > 0
        ? Math.round(
            roomUtilizations.reduce(
              (sum, r) => sum + r.utilizationPercentage,
              0,
            ) / roomUtilizations.length,
          )
        : 0;

    return {
      averageUtilization,
      rooms: roomUtilizations,
    };
  }

  /**
   * Calculates weekly room availability in wall-clock minutes using the first
   * configured slot start and the last configured slot end.
   *
   * The slot table currently starts at `07:30` and ends at `21:00`, so the
   * daily range is `810` minutes (`13.5` hours). Dashboard analytics define the
   * active week as Monday through Saturday, so the weekly total becomes
   * `4860` minutes.
   *
   * Input:
   * - Uses the static `SLOT_TIME_RANGES` configuration.
   * - No runtime parameters are required.
   *
   * Example:
   * - First slot: `{ start: '07:30', end: '08:20' }`
   * - Last slot: `{ start: '20:10', end: '21:00' }`
   * - Result: `4860`
   */
  private getTotalAvailableMinutesPerWeek(): number {
    const firstSlot = SLOT_TIME_RANGES[0];
    const lastSlot = SLOT_TIME_RANGES[SLOT_TIME_RANGES.length - 1];
    const dailyMinutes =
      timeToMinutes(lastSlot.end) - timeToMinutes(firstSlot.start);

    // Dashboard weekly analytics are defined Monday 'till Saturday.
    return dailyMinutes * 6;
  }

  /**
   * Rounds a decimal hour value to one digit after the decimal point.
   *
   * Input:
   * - `hours`: a wall-clock duration already converted to hours.
   *
   * Example:
   * - Input: `4.1666667`
   * - Result: `4.2`
   *
   * Example:
   * - Input: `81`
   * - Result: `81`
   */
  private roundHours(hours: number): number {
    return Math.round(hours * 10) / 10;
  }

  /**
   * Get weekly distribution of sessions
   */
  async getWeeklyDistribution(): Promise<WeeklyDistributionDto> {
    const versionId = await this.resolveActiveVersionId();
    const latestOptimization =
      await this.getLatestCompletedOptimization(versionId);
    const schedules = latestOptimization
      ? await prisma.scheduleEntry.findMany({
          where: {
            versionId,
            optimizationId: latestOptimization.id,
          },
          select: {
            day: true,
            duration: true,
          },
        })
      : [];

    // Group by day
    const dayStats: Record<
      string,
      { sessionsCount: number; totalHours: number }
    > = {
      MONDAY: { sessionsCount: 0, totalHours: 0 },
      TUESDAY: { sessionsCount: 0, totalHours: 0 },
      WEDNESDAY: { sessionsCount: 0, totalHours: 0 },
      THURSDAY: { sessionsCount: 0, totalHours: 0 },
      FRIDAY: { sessionsCount: 0, totalHours: 0 },
      SATURDAY: { sessionsCount: 0, totalHours: 0 },
    };

    schedules.forEach((schedule) => {
      const day = schedule.day;
      if (dayStats[day]) {
        dayStats[day].sessionsCount++;
        dayStats[day].totalHours += schedule.duration;
      }
    });

    const dayNames: Record<string, string> = {
      MONDAY: 'Senin',
      TUESDAY: 'Selasa',
      WEDNESDAY: 'Rabu',
      THURSDAY: 'Kamis',
      FRIDAY: 'Jumat',
      SATURDAY: 'Sabtu',
    };

    return {
      days: Object.entries(dayStats).map(([day, stats]) => ({
        day: dayNames[day] || day,
        sessionsCount: stats.sessionsCount,
        totalHours: stats.totalHours,
      })),
    };
  }

  /**
   * Get progress history from the latest completed optimization
   */
  async getLatestOptimizationProgress(): Promise<DashboardOptimizationProgressDto> {
    const versionId = await this.resolveActiveVersionId();
    const latestOptimization = await prisma.optimizationResult.findFirst({
      where: { versionId, status: OptimizationStatus.COMPLETED },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        iterationsData: {
          orderBy: { iteration: 'asc' },
          select: {
            iteration: true,
            cost: true,
            bestCost: true,
            temperature: true,
            hardViolations: true,
            softViolations: true,
            tabuHits: true,
            tabuListSize: true,
            acceptedMoves: true,
            rejectedMoves: true,
            totalReheats: true,
            stagnationCount: true,
            phase: true,
            improvement: true,
          },
        },
      },
    });

    if (!latestOptimization) {
      return {
        optimizationId: null,
        optimizationName: undefined,
        history: [],
      };
    }

    return {
      optimizationId: latestOptimization.id,
      optimizationName: latestOptimization.name,
      history: latestOptimization.iterationsData.map((item) => ({
        iteration: item.iteration,
        currentCost: Number(item.cost),
        bestCost: Number(item.bestCost ?? item.cost),
        temperature: item.temperature ? Number(item.temperature) : undefined,
        hardViolations: item.hardViolations,
        softViolations: item.softViolations,
        tabuHits: item.tabuHits,
        tabuListSize: item.tabuListSize,
        acceptedMoves: item.acceptedMoves ?? 0,
        rejectedMoves: item.rejectedMoves ?? 0,
        totalReheats: item.totalReheats ?? 0,
        stagnationCount: item.stagnationCount ?? 0,
        phase: item.phase ?? undefined,
        improvement: item.improvement ? Number(item.improvement) : 0,
      })),
    };
  }

  /**
   * Get recent activity log
   */
  async getRecentActivity(
    userId: string | null,
    page: number = 1,
    limit: number = 10,
  ): Promise<RecentActivityDto> {
    const skip = (page - 1) * limit;

    const [activities, total, unreadCount] = await Promise.all([
      prisma.activityLog.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      prisma.activityLog.count(),
      userId
        ? prisma.notificationCursor
            .findUnique({
              where: { userId },
              select: { lastReadAt: true },
            })
            .then((notificationCursor) =>
              prisma.activityLog.count({
                where: notificationCursor?.lastReadAt
                  ? { createdAt: { gt: notificationCursor.lastReadAt } }
                  : {},
              }),
            )
        : Promise.resolve(0),
    ]);

    return {
      activities: activities.map((activity) => ({
        id: activity.id,
        type: activity.type,
        description: activity.description,
        timestamp: activity.createdAt,
        metadata: {
          entityType: activityTypeToEntityType(activity.type),
          actorName: activity.user?.name ?? null,
          ...(activity.metadata as Record<string, any>),
        },
      })),
      unreadCount,
      hasMore: skip + activities.length < total,
      pagination: {
        page,
        limit,
        total,
      },
    };
  }

  async markRecentActivityRead(userId: string) {
    return prisma.notificationCursor.upsert({
      where: { userId },
      update: {
        lastReadAt: new Date(),
      },
      create: {
        userId,
        lastReadAt: new Date(),
      },
    });
  }

  async logActivity(
    userId: string | null,
    type: ActivityType,
    description: string,
    metadata?: Record<string, unknown>,
  ) {
    return this.activityLogService.logActivity(
      userId,
      type,
      description,
      metadata,
    );
  }
}
