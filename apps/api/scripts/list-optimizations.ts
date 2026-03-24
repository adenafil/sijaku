#!/usr/bin/env bun
/**
 * List recent optimizations from database
 */

import { getPrisma } from '@sijaku/database';

async function listOptimizations() {
  console.log('📋 Recent Optimizations\n');

  const prisma = await getPrisma();

  const optimizations = await prisma.optimizationResult.findMany({
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: {
      id: true,
      name: true,
      status: true,
      createdAt: true,
      hardViolations: true,
      softViolations: true,
      _count: {
        select: {
          violations: true,
        },
      },
    },
  });

  console.log(`Found ${optimizations.length} recent optimizations:\n`);
  console.log(`${'ID'.padEnd(30)} | ${'Name'.padEnd(30)} | ${'Status'.padEnd(12)} | Violations`);
  console.log('─'.repeat(100));

  for (const opt of optimizations) {
    console.log(
      `${opt.id.substring(0, 30).padEnd(30)} | ${opt.name.padEnd(30)} | ${opt.status.padEnd(12)} | ${opt._count.violations}`
    );
  }

  console.log('\nUse --optimization-id=<id> with the check-optimization-data script');

  await prisma.$disconnect();
}

listOptimizations().catch(console.error);
