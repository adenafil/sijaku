import { getPrisma as getDatabasePrisma } from '@sijaku/database/client';

export { getPrisma as getPrismaClient, getPrisma, prisma } from '@sijaku/database/client';
export type { PrismaClient } from '@sijaku/database/client';

export async function disconnectPrisma(): Promise<void> {
  const prismaClient = await getDatabasePrisma();
  await prismaClient.$disconnect();
}
