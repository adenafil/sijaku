import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const globalForPrisma = global as unknown as { 
  prisma: PrismaClient;
  prismaInitialized: boolean;
};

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
  if (globalForPrisma.prisma) {
    return globalForPrisma.prisma;
  }

  const prisma = await createPrismaClient();
  
  if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = prisma;
    globalForPrisma.prismaInitialized = true;
  }

  return prisma;
}

// Singleton instance that will be initialized
let prismaInstance: PrismaClient | null = null;

export async function getPrisma(): Promise<PrismaClient> {
  if (!prismaInstance) {
    prismaInstance = await initializePrisma();
  }
  return prismaInstance;
}

// For modules that need sync access but will be initialized
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(target, prop, receiver) {
    if (!prismaInstance) {
      throw new Error(
        'Prisma client not initialized. Call getPrisma() first or ensure prisma is initialized before use.'
      );
    }
    return Reflect.get(prismaInstance, prop, receiver);
  },
});

// Initialize on module load for production
if (process.env.NODE_ENV === 'production') {
  initializePrisma().catch(console.error);
}

// Graceful shutdown
process.on('beforeExit', async () => {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
});

process.on('SIGINT', async () => {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
  }
  process.exit(0);
});

process.on('SIGTERM', async () => {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
  }
  process.exit(0);
});

export * from '@prisma/client';
