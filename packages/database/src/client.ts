import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import type {} from './types/global';

export async function createPrismaClient(): Promise<PrismaClient> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is not set');
  }

  // Create MariaDB/MySQL connection pool
  const adapter = new PrismaMariaDb(connectionString);

  const prisma = new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

  return prisma;
}

// Initialize Prisma client
async function initializePrisma(): Promise<PrismaClient> {
  if (globalThis.prisma) {
    return globalThis.prisma;
  }

  const prisma = await createPrismaClient();

  if (process.env.NODE_ENV !== 'production') {
    globalThis.prisma = prisma;
    globalThis.prismaInitialized = true;
  }

  return prisma;
}

function getStoredPrisma(): PrismaClient | undefined {
  return globalThis.prisma;
}

function setStoredPrisma(prisma: PrismaClient | undefined): void {
  globalThis.prisma = prisma;
  globalThis.prismaInitialized = Boolean(prisma);
}

let prismaDisconnectPromise: Promise<void> | null = null;

export async function getPrisma(): Promise<PrismaClient> {
  const existingPrisma = getStoredPrisma();
  if (existingPrisma) {
    return existingPrisma;
  }

  const prisma = await initializePrisma();
  setStoredPrisma(prisma);
  return prisma;
}

export async function disconnectPrisma(): Promise<void> {
  const prismaClient = getStoredPrisma();
  if (!prismaClient) {
    return;
  }

  if (!prismaDisconnectPromise) {
    prismaDisconnectPromise = prismaClient
      .$disconnect()
      .catch((error: unknown) => {
        throw error;
      })
      .finally(() => {
        setStoredPrisma(undefined);
        prismaDisconnectPromise = null;
      });
  }

  await prismaDisconnectPromise;
}

// For modules that need sync access but will be initialized
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(target, prop, receiver) {
    const prismaClient = getStoredPrisma();
    if (!prismaClient) {
      throw new Error(
        'Prisma client not initialized. Call getPrisma() first or ensure prisma is initialized before use.'
      );
    }
    return Reflect.get(prismaClient, prop, receiver);
  },
});

// Initialize on module load for production
if (process.env.NODE_ENV === 'production') {
  initializePrisma().catch(console.error);
}

export * from '@prisma/client';
