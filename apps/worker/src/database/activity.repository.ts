import { ActivityType, Prisma } from '@sijaku/database';
import { getPrismaClient } from './client.js';

export async function logActivity(
  userId: string | null,
  type: ActivityType,
  description: string,
  metadata?: Prisma.InputJsonValue,
) {
  const prisma = await getPrismaClient();
  return prisma.activityLog.create({
    data: {
      userId,
      type,
      description,
      metadata: metadata ?? {},
    },
  });
}
