#!/usr/bin/env bun
/**
 * Constraint Checker Test Script
 *
 * Usage:
 *   bun run scripts/test-constraint-check.ts --entry-id=<id>
 *   bun run scripts/test-constraint-check.ts --entry-id=<id> --only-hard
 *   bun run scripts/test-constraint-check.ts --entry-id=<id> --only-soft
 *   bun run scripts/test-constraint-check.ts --entry-id=<id> --verbose
 *   bun run scripts/test-constraint-check.ts --entry-id=<id> --output=json
 */

import { parseArgs } from 'util';
import { fetchScheduleById, fetchAllRooms, fetchAllLecturers } from './utils/api-client.js';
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

// Parse CLI arguments
const { values } = parseArgs({
  args: Bun.argv,
  options: {
    'entry-id': { type: 'string' },
    'only-hard': { type: 'boolean', default: false },
    'only-soft': { type: 'boolean', default: false },
    'verbose': { type: 'boolean', default: false },
    'output': { type: 'string', default: 'console' }, // 'console' | 'json' | 'both'
  },
  strict: true,
  allowPositionals: true,
});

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

async function main() {
  const entryId = values['entry-id'];

  if (!entryId) {
    console.error('❌ Error: --entry-id is required');
    console.log('\nUsage:');
    console.log('  bun run scripts/test-constraint-check.ts --entry-id=<id>');
    console.log('  bun run scripts/test-constraint-check.ts --entry-id=<id> --only-hard');
    console.log('  bun run scripts/test-constraint-check.ts --entry-id=<id> --verbose');
    console.log('  bun run scripts/test-constraint-check.ts --entry-id=<id> --output=json');
    process.exit(1);
  }

  console.log(`🔍 Testing constraint checker for schedule entry: ${entryId}\n`);

  try {
    // Step 1: Fetch data from API
    console.log('📡 Fetching data from API...');
    const [scheduleEntry, rooms, lecturers] = await Promise.all([
      fetchScheduleById(entryId),
      fetchAllRooms(),
      fetchAllLecturers(),
    ]);

    console.log('✅ Data fetched successfully');
    console.log(`   - Schedule entry: ${scheduleEntry.course?.name || 'Unknown'}`);
    console.log(`   - Rooms: ${rooms.length}`);
    console.log(`   - Lecturers: ${lecturers.length}\n`);

    // Step 2: Map to Worker format
    console.log('🔄 Mapping API data to Worker format...');
    const mappedEntry = mapApiToWorkerScheduleEntry(scheduleEntry);

    // Validate mapping
    const validation = validateMappedEntry(mappedEntry);
    if (!validation.valid) {
      console.error('❌ Validation errors:');
      validation.errors.forEach((err) => console.error(`   - ${err}`));
      process.exit(1);
    }

    console.log('✅ Mapping complete');
    console.log(`   - Class: ${mappedEntry.classId} - ${mappedEntry.className}`);
    console.log(`   - Day: ${mappedEntry.timeSlot.day}`);
    console.log(`   - Time: ${mappedEntry.timeSlot.startTime} - ${mappedEntry.timeSlot.endTime}`);
    console.log(`   - Room: ${mappedEntry.room}`);
    console.log(`   - Lecturers: ${mappedEntry.lecturers.join(', ')}\n`);

    // Step 3: Create TimetableState
    const timeSlots = generateTimeSlots();
    const timetableState = {
      schedule: [mappedEntry],
      availableTimeSlots: timeSlots,
      rooms: rooms.map((r: any) => mapApiToWorkerRoom(r)),
      lecturers: lecturers.map((l: any) => mapApiToWorkerLecturer(l)),
    };

    // Step 4: Run constraint check
    console.log('⚖️  Running constraint checks...\n');
    const checker = new ConstraintChecker();
    const result = checker.check(timetableState) as ConstraintCheckResult;

    // Step 5: Display results
    displayResults(result, values);

    // Step 6: Save to JSON if requested
    if (values.output === 'json' || values.output === 'both') {
      const outputPath = resolve(process.cwd(), `constraint-test-${entryId}.json`);
      writeFileSync(
        outputPath,
        JSON.stringify(
          {
            entryId,
            apiData: scheduleEntry,
            mappedEntry,
            result,
            timestamp: new Date().toISOString(),
          },
          null,
          2
        )
      );
      console.log(`\n💾 Results saved to: ${outputPath}`);
    }

    // Exit with error code if not valid
    process.exit(result.isValid ? 0 : 1);
  } catch (error: any) {
    console.error('\n❌ Error:', error.message);
    if (values.verbose) {
      console.error(error.stack);
    }
    process.exit(1);
  }
}

function displayResults(
  result: ConstraintCheckResult,
  flags: {
    'only-hard'?: boolean;
    'only-soft'?: boolean;
    verbose?: boolean;
  }
) {
  const showHard = !flags['only-soft'];
  const showSoft = !flags['only-hard'];
  const verbose = flags.verbose;

  console.log('='.repeat(70));
  console.log('📊 CONSTRAINT CHECK RESULTS');
  console.log('='.repeat(70));

  // Overall status
  console.log(`\n✅ Valid: ${result.isValid ? 'YES ✓' : 'NO ✗'}`);
  console.log(`📈 Score: ${(result.score * 100).toFixed(1)}%`);

  // Hard violations
  if (showHard) {
    console.log('\n🔴 HARD CONSTRAINT VIOLATIONS');
    console.log('-'.repeat(70));

    if (result.hardViolations.length === 0) {
      console.log('✓ No hard violations found');
    } else {
      console.log(`✗ Found ${result.hardViolations.length} hard violation(s):\n`);
      result.hardViolations.forEach((v, i) => {
        console.log(`  ${i + 1}. [${v.constraintName}]`);
        console.log(`     ${v.description}`);
        if (verbose) {
          console.log(`     Type: ${v.type}`);
        }
        console.log();
      });
    }
  }

  // Soft violations
  if (showSoft) {
    console.log('\n🟡 SOFT CONSTRAINT VIOLATIONS');
    console.log('-'.repeat(70));

    if (result.softViolations.length === 0) {
      console.log('✓ No soft violations found');
    } else {
      console.log(`⚠️  Found ${result.softViolations.length} soft violation(s):\n`);
      const displayCount = verbose
        ? result.softViolations.length
        : Math.min(5, result.softViolations.length);

      result.softViolations.slice(0, displayCount).forEach((v, i) => {
        console.log(`  ${i + 1}. [${v.constraintName}]`);
        console.log(`     ${v.description}`);
        console.log();
      });

      if (!verbose && result.softViolations.length > 5) {
        console.log(
          `  ... and ${result.softViolations.length - 5} more (use --verbose to see all)\n`
        );
      }
    }
  }

  console.log('='.repeat(70));
}

// Run main
main();
