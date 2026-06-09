import './bootstrap-env.js';

/**
 * Runtime entrypoint for the BullMQ optimization queue consumer.
 *
 * This file is executed by `bun src/worker.ts` and is separate from the
 * package barrel at `apps/worker/index.ts`.
 */

import { createOptimizationWorker } from './queue/optimization.worker.js';
import { prisma, getPrisma, getOptimizationMasterDataCounts, disconnectPrisma } from './database/index.js';
import { startWorkerHeartbeat } from './monitoring/worker-heartbeat.js';
import { getMaskedDatabaseIdentity } from './utils/database-diagnostics.js';

console.log('='.repeat(70));
console.log('  SIJAKU OPTIMIZATION WORKER');
console.log('  BullMQ Queue Consumer');
console.log('='.repeat(70));

// Test database connection
async function testDatabaseConnection() {
  try {
    console.log('\n🔌 Testing database connection...');
    // Initialize prisma first
    await getPrisma();
    await prisma.$connect();
    console.log('✅ Database connected successfully');
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    process.exit(1);
  }
}

async function logDatabaseDiagnostics() {
  const identity = getMaskedDatabaseIdentity();
  console.log('🧭 Worker database target:', identity);

  const masterDataCounts = await getOptimizationMasterDataCounts();
  console.log('📊 Worker master data counts:', masterDataCounts);

  if (
    masterDataCounts.courses === 0 ||
    masterDataCounts.lecturers === 0 ||
    masterDataCounts.rooms === 0
  ) {
    console.warn(
      '⚠️  Worker database appears empty for optimization master data. Optimization jobs will fail until the worker points to the populated database.',
    );
  }
}

// Start worker
async function start() {
  try {
    // Test database connection
    await testDatabaseConnection();
    await logDatabaseDiagnostics();

    // Create and start optimization worker
    const worker = createOptimizationWorker();
    const stopHeartbeat = startWorkerHeartbeat();
    let isShuttingDown = false;

    const shutdown = async (signal: 'SIGINT' | 'SIGTERM') => {
      if (isShuttingDown) {
        return;
      }

      isShuttingDown = true;
      console.log(`\n\n🛑 Received ${signal}, shutting down gracefully...`);

      stopHeartbeat();

      try {
        await worker.close();
      } finally {
        await disconnectPrisma();
      }

      console.log('✅ Worker stopped');
      process.exit(0);
    };

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      await shutdown('SIGINT');
    });

    process.on('SIGTERM', async () => {
      await shutdown('SIGTERM');
    });

    console.log('\n✨ Worker is ready and waiting for jobs!');
    console.log('='.repeat(70));

  } catch (error) {
    console.error('Failed to start worker:', error);
    process.exit(1);
  }
}

// Start the worker
start();
