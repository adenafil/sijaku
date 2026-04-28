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

@Injectable()
export class DashboardService {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  /**
   * Get aggregated dashboard statistics
   */
  async getStats(): Promise<DashboardStatsDto> {
    // Get counts from database
    const [
      totalCourses,
      totalLecturers,
      totalRooms,
      scheduledSessions,
      latestOptimization,
      generalSettings,
    ] = await Promise.all([
      prisma.course.count(),
      prisma.lecturer.count(),
      prisma.room.count(),
      prisma.scheduleEntry.count(),
      prisma.optimizationResult.findFirst({
        where: { status: OptimizationStatus.COMPLETED },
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

    const latestBestCost = latestOptimization?.finalCost
      ? Number(latestOptimization.finalCost)
      : undefined;
    const latestHardViolations = latestOptimization?.hardViolations ?? undefined;
    const latestSoftViolations = latestOptimization?.softViolations ?? undefined;
    const latestTotalViolations =
      latestOptimization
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
   * Count schedule conflicts
   */
  private async countConflicts(): Promise<number> {
    // Get all schedule entries with their details
    const schedules = await prisma.scheduleEntry.findMany({
      include: {
        course: true,
        lecturer: true,
        room: true,
      },
    });

    let conflicts = 0;

    // Check for conflicts
    for (let i = 0; i < schedules.length; i++) {
      for (let j = i + 1; j < schedules.length; j++) {
        const a = schedules[i];
        const b = schedules[j];

        // Check if they overlap in time
        const aEndSlot = a.startSlot + a.duration;
        const bEndSlot = b.startSlot + b.duration;

        const timeOverlap =
          a.day === b.day && a.startSlot < bEndSlot && b.startSlot < aEndSlot;

        if (timeOverlap) {
          // Check lecturer conflict
          if (a.lecturerId === b.lecturerId) conflicts++;

          // Check room conflict
          if (a.roomId === b.roomId) conflicts++;

          // Check class/course conflict (same class scheduled twice)
          if (a.course.kelas === b.course.kelas) conflicts++;
        }
      }
    }

    return conflicts;
  }

  /**
   * Get room utilization data
   */
  async getRoomUtilization(): Promise<RoomUtilizationDto> {
    const rooms = await prisma.room.findMany({
      include: {
        scheduleEntries: true,
      },
    });

    // Calculate total available hours (12 hours/day * 6 days = 72 hours/week)
    const totalAvailableHours = 72;

    const roomUtilizations = rooms.map((room) => {
      // Calculate scheduled hours
      const scheduledHours = room.scheduleEntries.reduce((total, entry) => {
        return total + entry.duration;
      }, 0);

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
   * Get weekly distribution of sessions
   */
  async getWeeklyDistribution(): Promise<WeeklyDistributionDto> {
    const schedules = await prisma.scheduleEntry.findMany({
      include: {
        course: true,
      },
    });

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
    const latestOptimization = await prisma.optimizationResult.findFirst({
      where: { status: OptimizationStatus.COMPLETED },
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
    return this.activityLogService.logActivity(userId, type, description, metadata);
  }
}
