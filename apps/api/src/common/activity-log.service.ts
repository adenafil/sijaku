import { Injectable } from '@nestjs/common';
import { prisma } from '@sijaku/database';
import { ActivityType } from '@sijaku/database';

@Injectable()
export class ActivityLogService {
  private readonly activityLogMaxRows = Number.parseInt(
    process.env.ACTIVITY_LOG_MAX_ROWS ?? '1000',
    10,
  );

  async logActivity(
    userId: string | null,
    type: ActivityType,
    description: string,
    metadata?: Record<string, unknown>,
  ) {
    const maxRows = Number.isFinite(this.activityLogMaxRows)
      ? Math.max(10, this.activityLogMaxRows)
      : 1000;

    return prisma.$transaction(async (tx) => {
      const created = await tx.activityLog.create({
        data: {
          userId,
          type,
          description,
          metadata: (metadata || {}) as any,
        },
      });

      const total = await tx.activityLog.count();
      const overflow = total - maxRows;

      if (overflow > 0) {
        const oldestRows = await tx.activityLog.findMany({
          orderBy: { createdAt: 'asc' },
          take: overflow,
          select: { id: true },
        });

        if (oldestRows.length > 0) {
          await tx.activityLog.deleteMany({
            where: { id: { in: oldestRows.map((row) => row.id) } },
          });
        }
      }

      return created;
    });
  }
}
