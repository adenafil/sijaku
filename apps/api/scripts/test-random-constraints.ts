#!/usr/bin/env bun
/**
 * Random Constraint Checker Test Script
 *
 * Tests multiple random schedule entries to verify constraint checker works properly
 */

import { parseArgs } from 'util';
import { fetchSchedules, fetchScheduleById, fetchAllRooms, fetchAllLecturers } from './utils/api-client.js';
import {
  mapApiToWorkerScheduleEntry,
  mapApiToWorkerRoom,
  mapApiToWorkerLecturer,
  generateTimeSlots,
  validateMappedEntry,
  type WorkerScheduleEntry,
} from './utils/data-mapper.js';
import { writeFileSync } from 'fs';
import { resolve } from 'path';

// Import ConstraintChecker from worker package
import { ConstraintChecker } from '@sijaku/worker';

interface ConstraintCheckResult {
  isValid: boolean;
  hardViolations: Array<{
    type: 'hard';
    constraintName: string;
    description: string;
  }>;
  softViolations: Array<{
    type: 'soft';
    constraintName: string;
    description: string;
  }>;
  score: number;
}

async function getRandomScheduleIds(count: number): Promise<string[]> {
  console.log('📡 Fetching all schedule entries...');
  const allSchedules = await fetchSchedules();
  const scheduleIds = allSchedules.map((s: any) => s.id);
  
  console.log(`✅ Found ${scheduleIds.length} total schedule entries`);
  
  // Shuffle and take requested count
  const shuffled = [...scheduleIds].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, scheduleIds.length));
}

async function testSingleEntry(entryId: string, index: number, total: number): Promise<boolean> {
  console.log(`\n🔄 Testing entry ${index}/${total}: ${entryId}`);
  
  try {
    // Fetch individual schedule entry
    const scheduleEntry = await fetchScheduleById(entryId);
    
    // Fetch all rooms and lecturers
    const [rooms, lecturers] = await Promise.all([
      fetchAllRooms(),
      fetchAllLecturers(),
    ]);

    // Map to Worker format
    const mappedEntry = mapApiToWorkerScheduleEntry(scheduleEntry);

    // Validate mapping
    const validation = validateMappedEntry(mappedEntry);
    if (!validation.valid) {
      console.error('❌ Validation errors:');
      validation.errors.forEach((err) => console.error(`   - ${err}`));
      return false;
    }

    // Create TimetableState
    const timeSlots = generateTimeSlots();
    const timetableState = {
      schedule: [mappedEntry],
      availableTimeSlots: timeSlots,
      rooms: rooms.map((r: any) => mapApiToWorkerRoom(r)),
      lecturers: lecturers.map((l: any) => mapApiToWorkerLecturer(l)),
    };

    // Run constraint check
    const checker = new ConstraintChecker();
    const result = checker.check(timetableState) as ConstraintCheckResult;

    // Display results
    console.log(`   - Class: ${mappedEntry.classId} - ${mappedEntry.className}`);
    console.log(`   - Day: ${mappedEntry.timeSlot.day}`);
    console.log(`   - Time: ${mappedEntry.timeSlot.startTime} - ${mappedEntry.timeSlot.endTime}`);
    console.log(`   - Room: ${mappedEntry.room}`);
    console.log(`   - Lecturers: ${mappedEntry.lecturers.join(', ')}`);
    console.log(`   - Valid: ${result.isValid ? 'YES ✅' : 'NO ❌'}`);
    console.log(`   - Score: ${(result.score * 100).toFixed(1)}%`);
    console.log(`   - Hard violations: ${result.hardViolations.length}`);
    console.log(`   - Soft violations: ${result.softViolations.length}`);

    if (result.hardViolations.length > 0) {
      console.log('   🔴 Hard violations:');
      result.hardViolations.forEach(v => {
        console.log(`      - [${v.constraintName}] ${v.description}`);
      });
    }

    if (result.softViolations.length > 0) {
      console.log('   🟡 Soft violations:');
      result.softViolations.forEach(v => {
        console.log(`      - [${v.constraintName}] ${v.description}`);
      });
    }

    return result.isValid;
  } catch (error: any) {
    console.error(`❌ Error testing entry ${entryId}:`, error.message);
    return false;
  }
}

async function main() {
  const { values } = parseArgs({
    args: Bun.argv,
    options: {
      'count': { type: 'string', default: '5' },
      'output': { type: 'string', default: 'console' }, // 'console' | 'json' | 'both'
      'verbose': { type: 'boolean', default: false },
    },
    strict: true,
    allowPositionals: true,
  });

  const count = parseInt(values['count'] || '5', 10);
  console.log(`🔍 Testing constraint checker on ${count} random schedule entries\n`);

  try {
    // Get random schedule IDs
    const randomIds = await getRandomScheduleIds(count);
    
    if (randomIds.length === 0) {
      console.error('❌ No schedule entries found');
      process.exit(1);
    }

    console.log(`📋 Selected ${randomIds.length} random entries for testing:`);
    randomIds.forEach((id, i) => console.log(`   ${i + 1}. ${id}`));

    // Test each entry
    let validCount = 0;
    const results: Array<{
      entryId: string;
      isValid: boolean;
      testedAt: string;
    }> = [];

    for (let i = 0; i < randomIds.length; i++) {
      const isValid = await testSingleEntry(randomIds[i], i + 1, randomIds.length);
      if (isValid) validCount++;
      
      results.push({
        entryId: randomIds[i],
        isValid,
        testedAt: new Date().toISOString(),
      });
    }

    // Final summary
    console.log('\n' + '='.repeat(70));
    console.log('📊 FINAL SUMMARY');
    console.log('='.repeat(70));
    console.log(`✅ Valid entries: ${validCount}`);
    console.log(`❌ Invalid entries: ${randomIds.length - validCount}`);
    console.log(`📈 Success rate: ${((validCount / randomIds.length) * 100).toFixed(1)}%`);
    console.log('='.repeat(70));

    // Save to JSON if requested
    if (values.output === 'json' || values.output === 'both') {
      const outputPath = resolve(process.cwd(), `random-constraint-tests-${Date.now()}.json`);
      writeFileSync(
        outputPath,
        JSON.stringify(
          {
            testCount: count,
            validCount,
            invalidCount: randomIds.length - validCount,
            successRate: (validCount / randomIds.length) * 100,
            results,
            timestamp: new Date().toISOString(),
          },
          null,
          2
        )
      );
      console.log(`\n💾 Results saved to: ${outputPath}`);
    }

    process.exit(validCount === randomIds.length ? 0 : 1);
  } catch (error: any) {
    console.error('\n❌ Error:', error.message);
    if (values.verbose) {
      console.error(error.stack);
    }
    process.exit(1);
  }
}

// Run main
main();
