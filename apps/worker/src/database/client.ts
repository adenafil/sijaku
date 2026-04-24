import { PrismaClient } from '@prisma/client';
import { getPrisma as getSharedPrisma } from '@sijaku/database';

let prismaInstance: PrismaClient | null = null;

export async function getPrismaClient(): Promise<PrismaClient> {
  if (!prismaInstance) {
    prismaInstance = await getSharedPrisma();
  }
  return prismaInstance;
}

export { getPrismaClient as getPrisma };

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(target, prop, receiver) {
    if (!prismaInstance) {
      throw new Error(
        'Prisma client not initialized. Call getPrisma() first or ensure async operations complete before accessing prisma.'
      );
    }
    return Reflect.get(prismaInstance, prop, receiver);
  },
});
