import type { PrismaClient } from '@prisma/client';

export {};

declare global {
  var prisma: PrismaClient | undefined;
  var prismaInitialized: boolean | undefined;
}
