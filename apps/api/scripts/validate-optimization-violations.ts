#!/usr/bin/env bun
/**
 * Validate computed constraint violations vs DB optimization_violations records.
 *
 * Usage:
 *   bun run scripts/validate-optimization-violations.ts --optimization-id=<id>
 *   bun run scripts/validate-optimization-violations.ts --entry-id=<scheduleEntryId>
 *   bun run scripts/validate-optimization-violations.ts --optimization-id=<id> --output=json
 *   bun run scripts/validate-optimization-violations.ts --optimization-id=<id> --strict
 */

import { parseArgs } from 'util';
import { writeFileSync } from 'fs';
import { resolve } from 'path';
import { ConstraintChecker } from '@sijaku/worker';
import { getPrisma } from '@sijaku/database';
import {
  fetchSchedules,
  fetchScheduleById,
  fetchAllRooms,
  fetchAllLecturers,
} from './utils/api-client.js';
import {
  mapApiToWorkerScheduleEntry,
  mapApiToWorkerRoom,
  mapApiToWorkerLecturer,
  generateTimeSlots,
  validateMappedEntry,
} from './utils/data-mapper.js';

type ConstraintType = 'hard' | 'soft';

interface ViolationItem {
  constraintType: ConstraintType;
  constraintName: string;
  description: string;
}

interface CountedViolation {
  constraintType: ConstraintType;
  constraintName: string;
  description: string;
  count: number;
}

function extractRoomCodeFromOverflowDescription(description: string): string | null {
  const match = description.match(/using lab room\s+([^\s]+)\s+unnecessarily/i);
  return match?.[1] ?? null;
}

const { values } = parseArgs({
  args: Bun.argv,
  options: {
    'optimization-id': { type: 'string' },
    'entry-id': { type: 'string' },
    'strict': { type: 'boolean', default: false },
    'output': { type: 'string', default: 'console' }, // 'console' | 'json' | 'both'
  },
  strict: true,
  allowPositionals: true,
});

function normalizeDescription(text: string, strict: boolean): string {
  const compact = text.replace(/\s+/g, ' ').trim();
  return strict ? compact : compact.toLowerCase();
}

function toKey(v: ViolationItem, strict: boolean): string {
  const name = strict ? v.constraintName.trim() : v.constraintName.trim().toLowerCase();
  return `${v.constraintType}|${name}|${normalizeDescription(v.description, strict)}`;
}

function buildCountMap(items: ViolationItem[], strict: boolean): Map<string, CountedViolation> {
  const map = new Map<string, CountedViolation>();

  for (const item of items) {
    const key = toKey(item, strict);
    const current = map.get(key);

    if (current) {
      current.count += 1;
      continue;
    }

    map.set(key, {
      constraintType: item.constraintType,
      constraintName: item.constraintName,
      description: normalizeDescription(item.description, strict),
      count: 1,
    });
  }

  return map;
}

function diffCounts(
  source: Map<string, CountedViolation>,
  target: Map<string, CountedViolation>
): CountedViolation[] {
  const diff: CountedViolation[] = [];

  for (const [key, sourceItem] of source.entries()) {
    const targetCount = target.get(key)?.count ?? 0;
    const missingCount = sourceItem.count - targetCount;

    if (missingCount > 0) {
      diff.push({ ...sourceItem, count: missingCount });
    }
  }

  return diff.sort((a, b) => b.count - a.count);
}

async function resolveOptimizationId(): Promise<string> {
  const optimizationId = values['optimization-id'];
  const entryId = values['entry-id'];

  if (optimizationId) {
    return optimizationId;
  }

  if (!entryId) {
    throw new Error('Provide either --optimization-id or --entry-id');
  }

  const entry = await fetchScheduleById(entryId);
  if (!entry?.optimizationId) {
    throw new Error(`Schedule entry ${entryId} has no optimizationId`);
  }

  return entry.optimizationId;
}

async function main() {
  const strict = values.strict ?? false;
  const outputMode = values.output ?? 'console';

  console.log('🔍 Validating computed violations vs optimization_violations table\n');

  const optimizationId = await resolveOptimizationId();
  console.log(`🧩 Optimization ID: ${optimizationId}`);

  console.log('\n📡 Fetching schedules, rooms, and lecturers...');
  const [schedulesAll, rooms, lecturers] = await Promise.all([
    fetchSchedules(),
    fetchAllRooms(),
    fetchAllLecturers(),
  ]);
  const schedules = schedulesAll.filter((s: any) => s.optimizationId === optimizationId);

  if (schedules.length === 0) {
    throw new Error(`No schedules found for optimizationId=${optimizationId}`);
  }

  console.log(`✅ Schedules: ${schedules.length}`);
  console.log(`✅ Rooms: ${rooms.length}`);
  console.log(`✅ Lecturers: ${lecturers.length}`);

  console.log('\n🔄 Mapping schedules to worker format...');
  const mappedSchedule = schedules.map((entry: any) => mapApiToWorkerScheduleEntry(entry));

  const invalidMapped = mappedSchedule
    .map((entry: any) => ({ entry, validation: validateMappedEntry(entry) }))
    .filter((item: any) => !item.validation.valid);

  if (invalidMapped.length > 0) {
    console.log(`⚠️ Found ${invalidMapped.length} invalid mapped entries (will continue)`);
  }

  const checker = new ConstraintChecker();
  const timetableState = {
    schedule: mappedSchedule,
    availableTimeSlots: generateTimeSlots(),
    rooms: rooms.map((r: any) => mapApiToWorkerRoom(r)),
    lecturers: lecturers.map((l: any) => mapApiToWorkerLecturer(l)),
  };

  console.log('\n⚖️ Running constraint checker on full optimization schedule...');
  const computed = checker.check(timetableState);
  const computedViolations: ViolationItem[] = [
    ...computed.hardViolations.map((v) => ({
      constraintType: 'hard' as const,
      constraintName: v.constraintName,
      description: v.description,
    })),
    ...computed.softViolations.map((v) => ({
      constraintType: 'soft' as const,
      constraintName: v.constraintName,
      description: v.description,
    })),
  ];

  console.log(`✅ Computed violations: ${computedViolations.length}`);
  console.log(`   - Hard: ${computed.hardViolations.length}`);
  console.log(`   - Soft: ${computed.softViolations.length}`);

  console.log('\n🗄️ Fetching DB optimization_violations...');
  const prisma = await getPrisma();
  const dbRows = await prisma.optimizationViolation.findMany({
    where: { optimizationId },
    orderBy: [{ constraintType: 'asc' }, { constraintName: 'asc' }],
    select: {
      constraintType: true,
      constraintName: true,
      description: true,
      penalty: true,
    },
  });

  const dbViolations: ViolationItem[] = dbRows.map((row) => ({
    constraintType: row.constraintType as ConstraintType,
    constraintName: row.constraintName,
    description: row.description ?? '',
  }));

  console.log(`✅ DB violations: ${dbViolations.length}`);

  const computedMap = buildCountMap(computedViolations, strict);
  const dbMap = buildCountMap(dbViolations, strict);

  const missingInDb = diffCounts(computedMap, dbMap);
  const extraInDb = diffCounts(dbMap, computedMap);

  const match = missingInDb.length === 0 && extraInDb.length === 0;

  const summary = {
    optimizationId,
    strictMode: strict,
    scheduleCount: schedules.length,
    computed: {
      total: computedViolations.length,
      hard: computed.hardViolations.length,
      soft: computed.softViolations.length,
      score: computed.score,
      isValid: computed.isValid,
      uniqueKeys: computedMap.size,
    },
    db: {
      total: dbViolations.length,
      uniqueKeys: dbMap.size,
    },
    comparison: {
      match,
      missingInDbCount: missingInDb.reduce((sum, item) => sum + item.count, 0),
      extraInDbCount: extraInDb.reduce((sum, item) => sum + item.count, 0),
      missingInDb,
      extraInDb,
    },
    checkedAt: new Date().toISOString(),
  };

  const roomTypeMap = new Map<string, string>(
    rooms.map((r: any) => [
      String(r.code || '').toUpperCase(),
      String(r.type ?? '').toUpperCase(),
    ])
  );
  const suspiciousExtraOverflow = extraInDb.filter((item) => {
    if (item.constraintName !== 'Overflow Penalty') return false;
    const roomCode = extractRoomCodeFromOverflowDescription(item.description);
    if (!roomCode) return false;
    const roomType = roomTypeMap.get(roomCode.toUpperCase());
    return roomType !== undefined && !roomType.includes('LAB');
  });

  console.log('\n======================================================================');
  console.log('📊 VALIDATION SUMMARY');
  console.log('======================================================================');
  console.log(`Match: ${summary.comparison.match ? 'YES ✅' : 'NO ❌'}`);
  console.log(`Computed violations: ${summary.computed.total}`);
  console.log(`DB violations: ${summary.db.total}`);
  console.log(`Missing in DB: ${summary.comparison.missingInDbCount}`);
  console.log(`Extra in DB: ${summary.comparison.extraInDbCount}`);
  if (suspiciousExtraOverflow.length > 0) {
    console.log(
      `Suspicious extra overflow on non-lab rooms: ${suspiciousExtraOverflow.reduce((s, x) => s + x.count, 0)}`
    );
  }
  console.log('======================================================================');

  if (!match) {
    if (missingInDb.length > 0) {
      console.log('\n🔻 Missing in DB (computed but not found in table):');
      missingInDb.slice(0, 10).forEach((item, i) => {
        console.log(`  ${i + 1}. [${item.constraintType}] [${item.constraintName}] x${item.count}`);
        console.log(`     ${item.description}`);
      });
      if (missingInDb.length > 10) {
        console.log(`  ... and ${missingInDb.length - 10} more`);
      }
    }

    if (extraInDb.length > 0) {
      console.log('\n🔺 Extra in DB (exists in table but not computed now):');
      extraInDb.slice(0, 10).forEach((item, i) => {
        console.log(`  ${i + 1}. [${item.constraintType}] [${item.constraintName}] x${item.count}`);
        console.log(`     ${item.description}`);
      });
      if (extraInDb.length > 10) {
        console.log(`  ... and ${extraInDb.length - 10} more`);
      }
    }
  }

  if (outputMode === 'json' || outputMode === 'both') {
    const outputPath = resolve(
      process.cwd(),
      `validate-optimization-violations-${optimizationId}-${Date.now()}.json`
    );
    writeFileSync(outputPath, JSON.stringify(summary, null, 2));
    console.log(`\n💾 JSON report saved to: ${outputPath}`);
  }

  process.exit(match ? 0 : 1);
}

main().catch((error: any) => {
  console.error('\n❌ Error:', error?.message || error);
  process.exit(1);
});
