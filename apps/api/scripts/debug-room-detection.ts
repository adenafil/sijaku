#!/usr/bin/env bun
/**
 * Debug script to analyze room type detection in OverflowPenalty constraint
 * This traces exactly why certain rooms are being flagged as lab rooms
 */

import { fetchScheduleById, fetchAllRooms } from './utils/api-client.js';
import {
  mapApiToWorkerRoom,
  mapApiToWorkerScheduleEntry,
  type ApiScheduleEntry,
} from './utils/data-mapper.js';

// Inline constants from worker package to avoid import issues
const LAB_ROOMS = [
  "CM-206",
  "CM-207",
  "CM-LabVirtual",
  "CM-Lab3",
  "G5-Lab1",
  "G5-Lab2",
  "G5-LabAudioVisual",
];

const NON_LAB_ROOMS = [
  "B2-R1",
  "B3-R1",
  "B3-R2",
  "B3R3",
  "CM-101",
  "CM-102",
  "CM-103",
  "CM-201",
  "CM-202",
  "CM-203",
  "CM-204",
  "CM-205",
  "CM-208",
  "G2-R2",
  "G2-R3",
  "G2-R4",
  "G2-R5",
  "G2-R6",
  "G2-R7",
  "G3-R1",
  "G3-R2",
  "G3-R4",
  "G4-R1",
  "G4-R2",
  "G4-R3",
  "G4-R4",
];

const OPTIMIZATION_ID = process.argv
  .find((arg) => arg.startsWith('--optimization-id='))
  ?.split('=')[1];

const ENTRY_ID = process.argv
  .find((arg) => arg.startsWith('--entry-id='))
  ?.split('=')[1];

interface DebugResult {
  entryId: string;
  courseCode: string;
  courseName: string;
  roomCode: string;
  roomType: string;
  roomTypeLower: string;
  containsLab: boolean;
  inLabRoomsList: boolean;
  isDetectedAsLabRoom: boolean;
  needsLab: boolean;
  isOverflowToLab?: boolean;
  violation: boolean;
}

async function debugRoomDetection() {
  console.log('🔍 Debugging Room Type Detection for OverflowPenalty Constraint\n');

  if (!OPTIMIZATION_ID && !ENTRY_ID) {
    console.log('Usage: bun run scripts/debug-room-detection.ts --optimization-id=<id>');
    console.log('   or: bun run scripts/debug-room-detection.ts --entry-id=<id>');
    process.exit(1);
  }

  // Load all rooms from API
  console.log('📥 Loading rooms from API...');
  const apiRooms = await fetchAllRooms();
  console.log(`   Found ${apiRooms.length} rooms\n`);

  // Create room maps for debugging
  const workerRooms = apiRooms.map(mapApiToWorkerRoom);
  const roomMap = new Map(workerRooms.map((r) => [r.Code, r]));

  // Print room type analysis for all rooms
  console.log('📋 Room Type Analysis (All Rooms):');
  console.log('═'.repeat(100));
  console.log(
    `${'Code'.padEnd(20)} | ${'Type'.padEnd(30)} | ${'containsLab'.padEnd(12)} | ${'inLabRoomsList'.padEnd(15)} | ${'isLabRoom'.padEnd(10)} | Status`
  );
  console.log('─'.repeat(100));

  const suspiciousRooms: typeof workerRooms = [];

  for (const room of workerRooms) {
    const typeLower = room.Type.toLowerCase();
    const containsLab = typeLower.includes('lab');
    const inLabRoomsList = LAB_ROOMS.includes(room.Code);
    const isLabRoom = containsLab || inLabRoomsList;

    const isInNonLabList = NON_LAB_ROOMS.includes(room.Code);
    const isSuspicious = isLabRoom && isInNonLabList;

    if (isSuspicious) {
      suspiciousRooms.push(room);
    }

    console.log(
      `${room.Code.padEnd(20)} | ${room.Type.padEnd(30)} | ${String(containsLab).padEnd(12)} | ${String(inLabRoomsList).padEnd(15)} | ${String(isLabRoom).padEnd(10)} | ${isSuspicious ? '⚠️ SUSPICIOUS' : isLabRoom ? '🔴 Lab' : '🟢 Non-Lab'}`
    );
  }
  console.log('═'.repeat(100));

  if (suspiciousRooms.length > 0) {
    console.log('\n⚠️  SUSPICIOUS ROOMS DETECTED!');
    console.log('   These rooms are in NON_LAB_ROOMS list but detected as lab rooms:\n');
    for (const room of suspiciousRooms) {
      console.log(`   - ${room.Code}: Type="${room.Type}"`);
      console.log(`     Type.toLowerCase().includes('lab') = ${room.Type.toLowerCase().includes('lab')}`);
      console.log(`     LAB_ROOMS.includes('${room.Code}') = ${LAB_ROOMS.includes(room.Code)}`);
    }
  }

  // Check constants
  console.log('\n📊 Constants Check:');
  console.log(`   LAB_ROOMS.length: ${LAB_ROOMS.length}`);
  console.log(`   NON_LAB_ROOMS.length: ${NON_LAB_ROOMS.length}`);

  // Check for specific problematic rooms
  const problematicRooms = ['G2-R6', 'B2-R1', 'B3-R3', 'CM-102', 'CM-201'];
  console.log('\n🔍 Specific Room Check (violations from your report):');
  for (const code of problematicRooms) {
    const room = roomMap.get(code);
    if (room) {
      const containsLab = room.Type.toLowerCase().includes('lab');
      const inLabList = LAB_ROOMS.includes(code);
      console.log(`   ${code}:`);
      console.log(`      Type: "${room.Type}"`);
      console.log(`      Type includes 'lab': ${containsLab}`);
      console.log(`      In LAB_ROOMS list: ${inLabList}`);
      console.log(`      Is detected as lab: ${containsLab || inLabList}`);
    } else {
      console.log(`   ${code}: NOT FOUND in API rooms!`);
    }
  }

  // Now check specific schedule entries if provided
  if (ENTRY_ID) {
    console.log(`\n📋 Checking specific entry: ${ENTRY_ID}`);
    const apiEntry = await fetchScheduleById(ENTRY_ID);
    analyzeEntry(apiEntry, roomMap);
  }

  if (OPTIMIZATION_ID) {
    console.log(`\n📋 Checking optimization: ${OPTIMIZATION_ID}`);
    const { fetchSchedules } = await import('./utils/api-client.js');
    const schedules = await fetchSchedules({ optimizationId: OPTIMIZATION_ID });
    console.log(`   Found ${schedules.length} schedule entries\n`);

    // Check for overflow penalty violations
    const violations: DebugResult[] = [];

    for (const schedule of schedules) {
      const entry = mapApiToWorkerScheduleEntry(schedule);
      const room = roomMap.get(entry.room);

      if (!room) {
        console.log(`   ⚠️  Room not found: ${entry.room}`);
        continue;
      }

      const typeLower = room.Type.toLowerCase();
      const containsLab = typeLower.includes('lab');
      const inLabRoomsList = LAB_ROOMS.includes(room.Code);
      const isLabRoom = containsLab || inLabRoomsList;

      // This is the logic from OverflowPenalty constraint
      const isViolation = !entry.needsLab && (entry.isOverflowToLab || isLabRoom);

      if (isViolation) {
        violations.push({
          entryId: schedule.id,
          courseCode: entry.classId,
          courseName: entry.className,
          roomCode: room.Code,
          roomType: room.Type,
          roomTypeLower: typeLower,
          containsLab,
          inLabRoomsList,
          isDetectedAsLabRoom: isLabRoom,
          needsLab: entry.needsLab,
          violation: isViolation,
        });
      }
    }

    console.log(`   Found ${violations.length} OverflowPenalty violations\n`);

    if (violations.length > 0) {
      console.log('📊 Violation Details:');
      console.log('═'.repeat(120));
      for (const v of violations.slice(0, 20)) {
        console.log(`\n   Entry: ${v.entryId}`);
        console.log(`   Course: ${v.courseCode} - ${v.courseName}`);
        console.log(`   Room: ${v.roomCode} (Type: "${v.roomType}")`);
        console.log(`   Detection breakdown:`);
        console.log(`      • Type.toLowerCase() = "${v.roomTypeLower}"`);
        console.log(`      • includes('lab') = ${v.containsLab}`);
        console.log(`      • LAB_ROOMS.includes('${v.roomCode}') = ${v.inLabRoomsList}`);
        console.log(`      • isLabRoom = ${v.isDetectedAsLabRoom}`);
        console.log(`      • needsLab = ${v.needsLab}`);
        console.log(`      • isOverflowToLab = ${v.isOverflowToLab || false}`);
        console.log(`   Result: ${v.violation ? '❌ VIOLATION' : '✅ OK'}`);
      }
      console.log('═'.repeat(120));

      if (violations.length > 20) {
        console.log(`\n   ... and ${violations.length - 20} more violations`);
      }
    }
  }

  console.log('\n✅ Debug complete');
}

function analyzeEntry(apiEntry: ApiScheduleEntry, roomMap: Map<string, any>) {
  const entry = mapApiToWorkerScheduleEntry(apiEntry);
  const room = roomMap.get(entry.room);

  console.log('\n   Entry Analysis:');
  console.log(`      ID: ${apiEntry.id}`);
  console.log(`      Course: ${entry.classId} - ${entry.className}`);
  console.log(`      Room: ${entry.room}`);
  console.log(`      needsLab: ${entry.needsLab}`);

  if (room) {
    const typeLower = room.Type.toLowerCase();
    const containsLab = typeLower.includes('lab');
    const inLabRoomsList = LAB_ROOMS.includes(room.Code);
    const isLabRoom = containsLab || inLabRoomsList;

    console.log(`      Room Type: "${room.Type}"`);
    console.log(`      Type Lower: "${typeLower}"`);
    console.log(`      Contains 'lab': ${containsLab}`);
    console.log(`      In LAB_ROOMS: ${inLabRoomsList}`);
    console.log(`      Is detected as lab room: ${isLabRoom}`);

    if (!entry.needsLab && isLabRoom) {
      console.log(`      ❌ OVERFLOW PENALTY VIOLATION!`);
    }
  } else {
    console.log(`      ⚠️  Room ${entry.room} not found in room map!`);
  }
}

debugRoomDetection().catch(console.error);
