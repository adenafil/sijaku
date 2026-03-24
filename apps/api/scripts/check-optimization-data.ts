#!/usr/bin/env bun
/**
 * Check optimization stored data vs current room data
 * This helps diagnose if room types changed after optimization
 */

import { getPrisma } from '@sijaku/database';

const OPTIMIZATION_ID = process.argv
  .find((arg) => arg.startsWith('--optimization-id='))
  ?.split('=')[1];

async function checkOptimizationData() {
  if (!OPTIMIZATION_ID) {
    console.log('Usage: bun run scripts/check-optimization-data.ts --optimization-id=<id>');
    process.exit(1);
  }

  console.log(`🔍 Checking optimization: ${OPTIMIZATION_ID}\n`);

  const prisma = await getPrisma();

  // Get the optimization record
  const optimization = await prisma.optimizationResult.findUnique({
    where: { id: OPTIMIZATION_ID },
    select: {
      id: true,
      name: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      parameters: true,
    },
  });

  if (!optimization) {
    console.log('❌ Optimization not found');
    process.exit(1);
  }

  console.log('📋 Optimization Info:');
  console.log(`   Name: ${optimization.name}`);
  console.log(`   Status: ${optimization.status}`);
  console.log(`   Created: ${optimization.createdAt}`);
  console.log(`   Updated: ${optimization.updatedAt}`);

  // Get all violations for this optimization
  const violations = await prisma.optimizationViolation.findMany({
    where: { optimizationId: OPTIMIZATION_ID },
    orderBy: [{ constraintType: 'asc' }, { constraintName: 'asc' }],
  });

  console.log(`\n📊 Total violations: ${violations.length}`);

  // Filter Overflow Penalty violations
  const overflowViolations = violations.filter(
    (v) => v.constraintName === 'Overflow Penalty'
  );

  console.log(`   Overflow Penalty violations: ${overflowViolations.length}\n`);

  // Extract room codes from descriptions
  // Format: "Non-lab class XXX is using lab room YYY unnecessarily"
  const roomCodeRegex = /using lab room\s+(\S+)\s+unnecessarily/i;

  const roomViolations = new Map<string, number>();

  for (const v of overflowViolations) {
    const match = v.description?.match(roomCodeRegex);
    if (match) {
      const roomCode = match[1];
      roomViolations.set(roomCode, (roomViolations.get(roomCode) || 0) + 1);
    }
  }

  if (roomViolations.size > 0) {
    console.log('🏢 Rooms flagged as lab rooms in violations:');
    console.log('─'.repeat(60));
    for (const [roomCode, count] of roomViolations.entries()) {
      console.log(`   ${roomCode}: ${count} violation(s)`);
    }
    console.log('─'.repeat(60));
  }

  // Also check if we can find schedule entries with room snapshots
  const schedules = await prisma.scheduleEntry.findMany({
    where: { optimizationId: OPTIMIZATION_ID },
    select: {
      id: true,
      roomId: true,
      courseId: true,
      room: {
        select: {
          code: true,
          name: true,
          type: true,
        },
      },
      course: {
        select: {
          code: true,
          name: true,
          shouldOnTheLab: true,
        },
      },
    },
  });

  console.log(`\n📅 Schedule entries: ${schedules.length}`);

  // Find entries in the problematic rooms
  const problematicRooms = ['G2-R6', 'B2-R1', 'B3-R3', 'CM-102', 'CM-201'];

  console.log(`\n🔍 Checking specific rooms: ${problematicRooms.join(', ')}`);
  console.log('─'.repeat(100));

  for (const roomCode of problematicRooms) {
    const entriesInRoom = schedules.filter((s) => s.room?.code === roomCode);

    if (entriesInRoom.length > 0) {
      console.log(`\n   ${roomCode} (${entriesInRoom.length} entries):`);
      console.log(`      Current DB type: ${entriesInRoom[0].room?.type || 'N/A'}`);

      // Check if any entries don't need lab but are in this room
      const nonLabEntries = entriesInRoom.filter((e) => !e.course?.shouldOnTheLab);

      if (nonLabEntries.length > 0) {
        console.log(`      Non-lab classes in this room: ${nonLabEntries.length}`);
        for (const entry of nonLabEntries.slice(0, 3)) {
          console.log(`         - ${entry.course?.code}: ${entry.course?.name}`);
        }
        if (nonLabEntries.length > 3) {
          console.log(`         ... and ${nonLabEntries.length - 3} more`);
        }
      }
    } else {
      console.log(`\n   ${roomCode}: No entries found`);
    }
  }
  console.log('─'.repeat(100));

  // Summary
  console.log('\n📊 Summary:');
  console.log('   If these rooms currently have type "THEORY" but violations exist,');
  console.log('   it means the room type was changed AFTER the optimization ran.');
  console.log('   The violations are based on old room type data.');

  await prisma.$disconnect();
}

checkOptimizationData().catch(console.error);
