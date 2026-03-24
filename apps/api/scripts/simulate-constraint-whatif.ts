#!/usr/bin/env bun

import { parseArgs } from 'util';
import { writeFileSync } from 'fs';
import { resolve } from 'path';
import { ConstraintChecker } from '@sijaku/worker';
import {
  fetchSchedules,
  fetchAllRooms,
  fetchAllLecturers,
} from './utils/api-client.js';
import {
  mapApiToWorkerScheduleEntry,
  mapApiToWorkerRoom,
  mapApiToWorkerLecturer,
  generateTimeSlots,
} from './utils/data-mapper.js';
import {
  convertDayToEnglish,
  convertDayToIndonesian,
} from './utils/day-converter.js';

type ConstraintType = 'hard' | 'soft';

interface ViolationItem {
  type: ConstraintType;
  constraintName: string;
  description: string;
}

const { values } = parseArgs({
  args: Bun.argv,
  options: {
    'optimization-id': { type: 'string' },
    'schedule-id': { type: 'string' },
    'copy-slot-from-schedule-id': { type: 'string' },
    day: { type: 'string' },
    'start-slot': { type: 'string' },
    'room-code': { type: 'string' },
    'lecturer-code': { type: 'string' },
    output: { type: 'string', default: 'console' }, // 'console' | 'json' | 'both'
  },
  strict: true,
  allowPositionals: true,
});

function toDayEnum(englishDay: string): string {
  const normalized = englishDay.trim().toLowerCase();
  const map: Record<string, string> = {
    monday: 'MONDAY',
    tuesday: 'TUESDAY',
    wednesday: 'WEDNESDAY',
    thursday: 'THURSDAY',
    friday: 'FRIDAY',
    saturday: 'SATURDAY',
    sunday: 'SUNDAY',
  };

  return map[normalized] || 'MONDAY';
}

function flattenViolations(result: any): ViolationItem[] {
  return [
    ...result.hardViolations.map((v: any) => ({
      type: 'hard' as const,
      constraintName: v.constraintName,
      description: v.description,
    })),
    ...result.softViolations.map((v: any) => ({
      type: 'soft' as const,
      constraintName: v.constraintName,
      description: v.description,
    })),
  ];
}

function buildCountMap(items: ViolationItem[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const item of items) {
    const key = `${item.type}|${item.constraintName}|${item.description}`;
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

function diffCountMap(source: Map<string, number>, target: Map<string, number>) {
  const result: Array<{ key: string; count: number }> = [];
  for (const [key, count] of source.entries()) {
    const diff = count - (target.get(key) ?? 0);
    if (diff > 0) {
      result.push({ key, count: diff });
    }
  }
  return result.sort((a, b) => b.count - a.count);
}

function printTopDiff(label: string, data: Array<{ key: string; count: number }>) {
  if (data.length === 0) {
    console.log(`- ${label}: 0`);
    return;
  }

  console.log(`- ${label}: ${data.reduce((sum, item) => sum + item.count, 0)}`);
  data.slice(0, 5).forEach((item, index) => {
    const [type, name, description] = item.key.split('|');
    console.log(`  ${index + 1}. [${type}] [${name}] x${item.count}`);
    console.log(`     ${description}`);
  });

  if (data.length > 5) {
    console.log(`  ... and ${data.length - 5} more`);
  }
}

async function main() {
  const optimizationId = values['optimization-id'];
  const scheduleId = values['schedule-id'];

  if (!optimizationId) {
    console.error('❌ Error: --optimization-id is required');
    process.exit(1);
  }

  if (!scheduleId) {
    console.error('❌ Error: --schedule-id is required');
    process.exit(1);
  }

  const dayArg = values.day;
  const startSlotArg = values['start-slot'];
  const roomCodeArg = values['room-code'];
  const lecturerCodeArg = values['lecturer-code'];
  const copySlotFromScheduleIdArg = values['copy-slot-from-schedule-id'];

  if (!dayArg && !startSlotArg && !roomCodeArg && !lecturerCodeArg && !copySlotFromScheduleIdArg) {
    console.error('❌ Error: provide at least one simulation field: --day, --start-slot, --room-code, --lecturer-code, --copy-slot-from-schedule-id');
    process.exit(1);
  }

  const outputMode = values.output ?? 'console';

  console.log('🧪 Constraint What-If Simulation (read-only)');
  console.log(`Optimization ID: ${optimizationId}`);
  console.log(`Schedule ID: ${scheduleId}`);

  console.log('\n📡 Fetching schedules, rooms, and lecturers...');
  const [rawSchedules, rooms, lecturers] = await Promise.all([
    fetchSchedules({ optimizationId }),
    fetchAllRooms(),
    fetchAllLecturers(),
  ]);

  const scheduleById = new Map<string, any>();
  for (const schedule of rawSchedules) {
    if (!scheduleById.has(schedule.id)) {
      scheduleById.set(schedule.id, schedule);
    }
  }
  const allSchedules = Array.from(scheduleById.values());

  const duplicateCount = rawSchedules.length - allSchedules.length;
  if (duplicateCount > 0) {
    console.log(`⚠️ Deduplicated ${duplicateCount} duplicate schedule rows by id before checking.`);
  }

  if (allSchedules.length === 0) {
    throw new Error(`No schedules found for optimizationId=${optimizationId}`);
  }

  const targetIndex = allSchedules.findIndex((s: any) => s.id === scheduleId);
  if (targetIndex < 0) {
    throw new Error(`Schedule ${scheduleId} not found in optimization ${optimizationId}`);
  }

  const simulatedSchedules = structuredClone(allSchedules);
  const target = simulatedSchedules[targetIndex];

  console.log(`✅ Loaded ${allSchedules.length} schedules`);
  console.log(`Target class: ${target.course?.code} - ${target.course?.name}`);

  let resolvedDayArg = dayArg;
  let resolvedStartSlotArg = startSlotArg;
  let resolvedRoomCodeArg = roomCodeArg;

  if (copySlotFromScheduleIdArg) {
    const source = allSchedules.find((s: any) => s.id === copySlotFromScheduleIdArg);
    if (!source) {
      throw new Error(`Source schedule not found: ${copySlotFromScheduleIdArg}`);
    }
    if (source.id === scheduleId) {
      throw new Error('--copy-slot-from-schedule-id cannot be the same as --schedule-id');
    }

    resolvedDayArg = convertDayToEnglish(source.timeSlot?.day || source.day || 'Monday');
    resolvedStartSlotArg = String(source.startSlot || source.timeSlot?.period || 1);
    resolvedRoomCodeArg = source.room?.code || source.roomCode;

    console.log(
      `ℹ️ Copying slot from ${copySlotFromScheduleIdArg}: ${resolvedDayArg}, slot ${resolvedStartSlotArg}, room ${resolvedRoomCodeArg}`
    );
  }

  if (resolvedRoomCodeArg) {
    const room = rooms.find(
      (r: any) => String(r.code).toUpperCase() === resolvedRoomCodeArg.toUpperCase()
    );
    if (!room) {
      throw new Error(`Room code not found: ${resolvedRoomCodeArg}`);
    }

    target.roomId = room.id;
    target.room = {
      id: room.id,
      code: room.code,
      name: room.name,
      capacity: room.capacity,
      type: room.type,
    };
  }

  if (lecturerCodeArg) {
    const lecturer = lecturers.find(
      (l: any) => String(l.code).toUpperCase() === lecturerCodeArg.toUpperCase()
    );
    if (!lecturer) {
      throw new Error(`Lecturer code not found: ${lecturerCodeArg}`);
    }

    target.lecturerId = lecturer.id;
    target.lecturer = {
      id: lecturer.id,
      code: lecturer.code,
      name: lecturer.name,
    };
  }

  const englishDay = resolvedDayArg
    ? convertDayToEnglish(resolvedDayArg)
    : convertDayToEnglish(target.timeSlot.day);
  const startSlot = resolvedStartSlotArg
    ? Number.parseInt(resolvedStartSlotArg, 10)
    : Number.parseInt(String(target.startSlot || target.timeSlot.period), 10);

  if (Number.isNaN(startSlot) || startSlot < 1 || startSlot > 17) {
    throw new Error(`Invalid --start-slot value: ${startSlotArg}. Expected 1..17`);
  }

  const duration = Number(target.duration) || Number(target.course?.sks) || 1;
  const endSlot = startSlot + duration - 1;
  if (endSlot > 17) {
    throw new Error(
      `Invalid simulated timeslot: start-slot=${startSlot}, duration=${duration} exceeds max slot 17`
    );
  }

  const timeSlots = generateTimeSlots();
  const startSlotData = timeSlots.find(
    (slot) => slot.day === englishDay && slot.period === startSlot
  );
  const endSlotData = timeSlots.find(
    (slot) => slot.day === englishDay && slot.period === endSlot
  );

  if (!startSlotData || !endSlotData) {
    throw new Error('Unable to resolve simulated start/end time from slot mapping');
  }

  target.day = toDayEnum(englishDay);
  target.startSlot = startSlot;
  target.startTime = startSlotData.startTime;
  target.endTime = endSlotData.endTime;
  target.timeSlot = {
    period: startSlot,
    day: convertDayToIndonesian(englishDay),
    startTime: startSlotData.startTime,
    endTime: endSlotData.endTime,
  };

  console.log('\n🛠️ Applied simulation:');
  console.log(`- day: ${englishDay}`);
  console.log(`- start-slot: ${startSlot}`);
  console.log(`- time: ${target.startTime} - ${target.endTime}`);
  if (resolvedRoomCodeArg) console.log(`- room-code: ${resolvedRoomCodeArg}`);
  if (lecturerCodeArg) console.log(`- lecturer-code: ${lecturerCodeArg}`);

  const checker = new ConstraintChecker();

  const baselineState = {
    schedule: allSchedules.map((entry: any) => mapApiToWorkerScheduleEntry(entry)),
    availableTimeSlots: timeSlots,
    rooms: rooms.map((r: any) => mapApiToWorkerRoom(r)),
    lecturers: lecturers.map((l: any) => mapApiToWorkerLecturer(l)),
  };

  const simulatedState = {
    schedule: simulatedSchedules.map((entry: any) => mapApiToWorkerScheduleEntry(entry)),
    availableTimeSlots: timeSlots,
    rooms: rooms.map((r: any) => mapApiToWorkerRoom(r)),
    lecturers: lecturers.map((l: any) => mapApiToWorkerLecturer(l)),
  };

  console.log('\n⚖️ Running baseline check...');
  const baselineResult = checker.check(baselineState);

  console.log('⚖️ Running simulated check...');
  const simulatedResult = checker.check(simulatedState);

  const baselineViolations = flattenViolations(baselineResult);
  const simulatedViolations = flattenViolations(simulatedResult);

  const baselineMap = buildCountMap(baselineViolations);
  const simulatedMap = buildCountMap(simulatedViolations);

  const addedViolations = diffCountMap(simulatedMap, baselineMap);
  const removedViolations = diffCountMap(baselineMap, simulatedMap);

  console.log('\n======================================================================');
  console.log('📊 SIMULATION SUMMARY');
  console.log('======================================================================');
  console.log(`Baseline score: ${(baselineResult.score * 100).toFixed(1)}%`);
  console.log(`Simulated score: ${(simulatedResult.score * 100).toFixed(1)}%`);
  console.log(`Delta score: ${((simulatedResult.score - baselineResult.score) * 100).toFixed(1)}%`);
  console.log(`Baseline violations: ${baselineViolations.length}`);
  console.log(`Simulated violations: ${simulatedViolations.length}`);
  console.log(`Delta violations: ${simulatedViolations.length - baselineViolations.length}`);
  console.log('======================================================================');

  console.log('\n🔺 Violations added by simulation:');
  printTopDiff('added', addedViolations);

  console.log('\n🔻 Violations removed by simulation:');
  printTopDiff('removed', removedViolations);

  const report = {
    optimizationId,
    scheduleId,
    simulationInput: {
      day: resolvedDayArg ?? null,
      startSlot,
      roomCode: resolvedRoomCodeArg ?? null,
      lecturerCode: lecturerCodeArg ?? null,
      copySlotFromScheduleId: copySlotFromScheduleIdArg ?? null,
    },
    baseline: {
      score: baselineResult.score,
      isValid: baselineResult.isValid,
      hardViolations: baselineResult.hardViolations.length,
      softViolations: baselineResult.softViolations.length,
      totalViolations: baselineViolations.length,
    },
    simulated: {
      score: simulatedResult.score,
      isValid: simulatedResult.isValid,
      hardViolations: simulatedResult.hardViolations.length,
      softViolations: simulatedResult.softViolations.length,
      totalViolations: simulatedViolations.length,
    },
    diff: {
      scoreDelta: simulatedResult.score - baselineResult.score,
      violationDelta: simulatedViolations.length - baselineViolations.length,
      addedViolations,
      removedViolations,
    },
    checkedAt: new Date().toISOString(),
  };

  if (outputMode === 'json' || outputMode === 'both') {
    const outputPath = resolve(
      process.cwd(),
      `constraint-whatif-${optimizationId}-${scheduleId}-${Date.now()}.json`
    );
    writeFileSync(outputPath, JSON.stringify(report, null, 2));
    console.log(`\n💾 JSON report saved to: ${outputPath}`);
  }
}

main().catch((error: any) => {
  console.error('\n❌ Error:', error?.message || error);
  process.exit(1);
});
