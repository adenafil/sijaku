/**
 * Runtime entrypoint for the BullMQ optimization queue consumer.
 *
 * This file is executed by `bun src/worker.ts` and is separate from the
 * package barrel at `apps/worker/index.ts`.
 */

import { createOptimizationWorker } from './queue/optimization.worker.js';
import { prisma, getPrisma } from './database/index.js';
import { startWorkerHeartbeat } from './monitoring/worker-heartbeat.js';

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

// Start worker
async function start() {
  try {
    // Test database connection
    await testDatabaseConnection();

    // Create and start optimization worker
    const worker = createOptimizationWorker();
    const stopHeartbeat = startWorkerHeartbeat();

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      console.log('\n\n🛑 Received SIGINT, shutting down gracefully...');
      stopHeartbeat();
      await worker.close();
      await prisma.$disconnect();
      console.log('✅ Worker stopped');
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      console.log('\n\n🛑 Received SIGTERM, shutting down gracefully...');
      stopHeartbeat();
      await worker.close();
      await prisma.$disconnect();
      console.log('✅ Worker stopped');
      process.exit(0);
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
