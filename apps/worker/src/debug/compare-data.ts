/**
 * Debug script: Compare Excel vs Database data and optimization results
 * Run: bun run src/debug/compare-data.ts
 */

import { loadDataFromExcel } from '../data/index.js';
import { getOptimizationData } from '../database/index.js';
import { generateInitialSolution } from '../utils/initial-solution.js';
import { SimulatedAnnealing } from 'timetable-sa';
import type { SAConfig, Constraint, MoveGenerator } from 'timetable-sa';
import type { TimetableState, ScheduleEntry } from '../types/index.js';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  NoLecturerConflict,
  NoRoomConflict,
  RoomCapacity,
  NoProdiConflict,
  MaxDailyPeriods,
  ClassTypeTime,
  SaturdayRestriction,
  PrayerTimeStart,
  ExclusiveRoom,
} from '../constraints/hard/index.js';
import {
  Compactness,
  EveningClassPriority,
  OverflowPenalty,
  PrayerTimeOverlap,
  PreferredRoom,
  PreferredTime,
  ResearchDay,
  TransitTime,
  ClassDailyCourseLoadPreference,
} from '../constraints/soft/index.js';
import {
  ChangeTimeSlot,
  ChangeRoom,
  SwapClasses,
  ChangeTimeSlotAndRoom,
  FixLecturerConflict,
  FixRoomConflict,
  FixMaxDailyPeriods,
  FixRoomCapacity,
} from '../moves/index.js';
import fs from 'fs';

const workerSrcDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Transform functions copied from worker
function transformCoursesData(courses: any[]) {
  return courses.map((course) => {
    const lecturers = course.lecturers || [];
    const primaryLecturers = lecturers.filter((l: any) => 
      l.lecturerType === 'PRIMARY_1' || l.lecturerType === 'PRIMARY_2'
    );
    const externalLecturers = lecturers.filter((l: any) => 
      l.lecturerType === 'EXTERNAL_1' || l.lecturerType === 'EXTERNAL_2'
    );

    return {
      Prodi: (course.prodi?.name || 'Unknown').toUpperCase(),
      Kelas: course.kelas || 'A',
      Kode_Matakuliah: course.code,
      Mata_Kuliah: course.name,
      SKS: course.sks,
      Jenis: course.jenis,
      Peserta: course.peserta,
      Kode_Dosen1: primaryLecturers[0]?.lecturer?.code || '',
      Kode_Dosen2: primaryLecturers[1]?.lecturer?.code || '',
      Kode_Dosen_Prodi_Lain1: externalLecturers[0]?.lecturer?.code || '',
      Kode_Dosen_Prodi_Lain2: externalLecturers[1]?.lecturer?.code || '',
      Class_Type: course.classType?.toLowerCase() || 'pagi',
      should_on_the_lab: course.shouldOnTheLab ? 'yes' : 'no',
      rooms: course.rooms?.map((r: any) => r.room?.code).filter(Boolean).join(', ') || '',
    };
  });
}

function transformRoomsData(rooms: any[]) {
  return rooms.map((room) => ({
    Code: room.code,
    Name: room.name,
    Type: room.type === 'LAB_MULTIMEDIA' ? 'Lab Multimedia' : 'theory',
    Capacity: room.capacity,
  }));
}

function transformLecturersData(lecturers: any[]) {
  const slotTimeRanges = [
    { start: '07.30', end: '08.20' },
    { start: '08.20', end: '09.10' },
    { start: '09.10', end: '10.00' },
    { start: '10.00', end: '10.50' },
    { start: '10.50', end: '11.40' },
    { start: '11.40', end: '12.30' },
    { start: '12.30', end: '13.20' },
    { start: '13.20', end: '14.10' },
    { start: '14.10', end: '15.00' },
    { start: '15.00', end: '15.30' },
    { start: '15.30', end: '16.20' },
    { start: '16.20', end: '17.00' },
    { start: '17.10', end: '18.00' },
    { start: '18.00', end: '18.30' },
    { start: '18.30', end: '19.20' },
    { start: '19.20', end: '20.10' },
    { start: '20.10', end: '21.00' },
  ] as const;

  return lecturers.map((lecturer) => {
    const preferredTimes = lecturer.preferredTimes || [];
    const preferredTimeStr = preferredTimes
      .map((pt: any) => {
        // Convert MONDAY → Monday, etc.
        const dayName = pt.day.charAt(0) + pt.day.slice(1).toLowerCase();
        const start = slotTimeRanges[pt.startSlot - 1]?.start ?? slotTimeRanges[0].start;
        const end = slotTimeRanges[pt.endSlot - 1]?.end ?? slotTimeRanges[0].end;
        return `${start} - ${end} ${dayName}`;
      })
      .join(', ');

    const researchDays = lecturer.researchDays || [];
    const researchDayStr = researchDays.map((rd: any) => rd.day.charAt(0) + rd.day.slice(1).toLowerCase()).join(', ');

    return {
      'Prodi Code': lecturer.prodi?.code || 'UNK',
      Code: lecturer.code,
      Name: lecturer.name,
      Prefered_Time: preferredTimeStr,
      Research_Day: researchDayStr,
      Transit_Time: lecturer.transitTime || 0,
      Max_Daily_Periods: lecturer.maxDailyPeriods || 8,
      Prefered_Room: lecturer.preferredRoom || '',
    };
  });
}

function compareData(excelData: any, dbData: any, label: string) {
  console.log(`\n📊 Comparing ${label}:`);
  console.log(`  Excel count: ${excelData.length}`);
  console.log(`  DB count: ${dbData.length}`);
  
  if (excelData.length !== dbData.length) {
    console.log(`  ⚠️  COUNT MISMATCH!`);
  }
  
  // Check first item structure
  if (excelData.length > 0 && dbData.length > 0) {
    const excelKeys = Object.keys(excelData[0]).sort();
    const dbKeys = Object.keys(dbData[0]).sort();
    
    console.log(`  Excel keys: ${excelKeys.join(', ')}`);
    console.log(`  DB keys: ${dbKeys.join(', ')}`);
    
    if (JSON.stringify(excelKeys) !== JSON.stringify(dbKeys)) {
      console.log(`  ⚠️  STRUCTURE MISMATCH!`);
      const onlyInExcel = excelKeys.filter(k => !dbKeys.includes(k));
      const onlyInDb = dbKeys.filter(k => !excelKeys.includes(k));
      if (onlyInExcel.length) console.log(`     Only in Excel: ${onlyInExcel.join(', ')}`);
      if (onlyInDb.length) console.log(`     Only in DB: ${onlyInDb.join(', ')}`);
    }
    
    // Compare sample values
    console.log(`\n  Sample comparison (first item):`);
    const allKeys = [...new Set([...excelKeys, ...dbKeys])];
    allKeys.forEach(key => {
      const excelVal = excelData[0][key];
      const dbVal = dbData[0][key];
      if (JSON.stringify(excelVal) !== JSON.stringify(dbVal)) {
        console.log(`    ${key}:`);
        console.log(`      Excel: ${JSON.stringify(excelVal)}`);
        console.log(`      DB:    ${JSON.stringify(dbVal)}`);
      }
    });
  }
}

async function runOptimization(data: any, label: string) {
  console.log(`\n${'='.repeat(70)}`);
  console.log(`🚀 Running optimization with ${label}`);
  console.log(`${'='.repeat(70)}`);
  
  // Filter out classes without lecturers to match DB behavior
  const validClasses = data.classes.filter((cls: any) => {
    const hasLecturer = cls.Kode_Dosen1 || cls.Kode_Dosen2 || 
                        cls.Kode_Dosen_Prodi_Lain1 || cls.Kode_Dosen_Prodi_Lain2;
    return hasLecturer;
  });
  
  const filteredData = {
    ...data,
    classes: validClasses
  };
  
  console.log(`\n📊 Filtered data: ${validClasses.length}/${data.classes.length} classes have lecturers`);
  
  // Generate initial solution with deterministic seed
  console.log('\n🏗️  Generating initial timetable...');
  const initialState = generateInitialSolution(filteredData, { randomize: true, seed: 12345 });
  console.log(`✅ Initial: ${initialState.schedule.length}/${filteredData.classes.length} classes placed`);
  
  // Define constraints
  const constraints: Constraint<TimetableState>[] = [
    new NoLecturerConflict(),
    new NoRoomConflict(),
    new RoomCapacity(),
    new NoProdiConflict(),
    new MaxDailyPeriods(),
    new ClassTypeTime(),
    new SaturdayRestriction(),
    new PrayerTimeStart(),
    new ExclusiveRoom(),
    new PreferredTime(10),
    new PreferredRoom(10),
    new TransitTime(5),
    new Compactness(15),
    new PrayerTimeOverlap(20),
    new EveningClassPriority(20),
    new ResearchDay(10),
    new OverflowPenalty(10),
    new ClassDailyCourseLoadPreference(35),
  ];
  
  const moveGenerators: MoveGenerator<TimetableState>[] = [
    new FixLecturerConflict(),
    new FixRoomConflict(),
    new FixMaxDailyPeriods(),
    new FixRoomCapacity(),
    new ChangeTimeSlotAndRoom(),
    new ChangeTimeSlot(),
    new ChangeRoom(),
    new SwapClasses(),
  ];
  
  const config: SAConfig<TimetableState> = {
    initialTemperature: 100000,
    minTemperature: 0.0000001,
    coolingRate: 0.9995,
    maxIterations: 20000,
    hardConstraintWeight: 100000,
    reheatingThreshold: 500,
    reheatingFactor: 150,
    maxReheats: 10,
    tabuSearchEnabled: true,
    tabuTenure: 50,
    maxTabuListSize: 1000,
    aspirationEnabled: true,
    enableIntensification: false,
    operatorSelectionMode: 'hybrid',
    cloneState: (state) => ({
      ...state,
      schedule: state.schedule.map((entry: ScheduleEntry) => ({ ...entry })),
    }),
    logging: {
      enabled: false, // Disable for cleaner output
      level: 'info',
      logInterval: 500,
    },
    onProgress: async (iteration: number, cost: number, temperature: number, _state: TimetableState | null, stats: any) => {
      if (iteration % 2000 === 0 || iteration === 20000) {
        console.log(`  [${label}] Iter ${iteration}: Cost=${cost.toFixed(2)}, Hard=${stats.hardViolations}, Soft=${stats.softViolations}`);
      }
    },
  };
  
  const startTime = Date.now();
  const solver = new SimulatedAnnealing(initialState, constraints, moveGenerators, config);
  const solution = await solver.solve();
  const executionTime = Date.now() - startTime;
  
  console.log(`\n✅ ${label} Results:`);
  console.log(`   Fitness: ${solution.fitness.toFixed(2)}`);
  console.log(`   Hard violations: ${solution.hardViolations}`);
  console.log(`   Soft violations: ${solution.softViolations}`);
  console.log(`   Iterations: ${solution.iterations}`);
  console.log(`   Time: ${(executionTime / 1000).toFixed(2)}s`);
  
  return {
    fitness: solution.fitness,
    hardViolations: solution.hardViolations,
    softViolations: solution.softViolations,
    iterations: solution.iterations,
    executionTime,
    initialPlaced: initialState.schedule.length,
    totalClasses: data.classes.length,
  };
}

async function main() {
  console.log('='.repeat(70));
  console.log('  DATA COMPARISON & OPTIMIZATION DEBUG');
  console.log('='.repeat(70));
  
  // 1. Load Excel data
  console.log('\n📂 Loading Excel data...');
  const excelPath = resolve(workerSrcDir, 'data_uisi.xlsx');
  const excelRaw = loadDataFromExcel(excelPath);
  console.log(`✅ Excel: ${excelRaw.classes.length} classes, ${excelRaw.lecturers.length} lecturers, ${excelRaw.rooms.length} rooms`);
  
  // 2. Load and transform DB data
  console.log('\n📂 Loading DB data...');
  const dbRaw = await getOptimizationData();
  console.log(`✅ DB Raw: ${dbRaw.courses.length} courses, ${dbRaw.lecturers.length} lecturers, ${dbRaw.rooms.length} rooms`);
  
  const dbTransformed = {
    classes: transformCoursesData(dbRaw.courses),
    lecturers: transformLecturersData(dbRaw.lecturers),
    rooms: transformRoomsData(dbRaw.rooms),
  };
  console.log(`✅ DB Transformed: ${dbTransformed.classes.length} classes, ${dbTransformed.lecturers.length} lecturers, ${dbTransformed.rooms.length} rooms`);
  
  // 3. Compare data structures
  compareData(excelRaw.classes, dbTransformed.classes, 'Classes');
  compareData(excelRaw.lecturers, dbTransformed.lecturers, 'Lecturers');
  compareData(excelRaw.rooms, dbTransformed.rooms, 'Rooms');
  
  // 4. Run optimization with both datasets
  console.log('\n' + '='.repeat(70));
  console.log('  RUNNING OPTIMIZATIONS');
  console.log('='.repeat(70));
  
  const excelResult = await runOptimization(excelRaw, 'EXCEL');
  const dbResult = await runOptimization(dbTransformed, 'DATABASE');
  
  // 5. Compare results
  console.log('\n' + '='.repeat(70));
  console.log('  RESULTS COMPARISON');
  console.log('='.repeat(70));
  console.log(`                     EXCEL        DATABASE      DIFFERENCE`);
  console.log(`Fitness:             ${excelResult.fitness.toFixed(2).padEnd(12)} ${dbResult.fitness.toFixed(2).padEnd(12)} ${(dbResult.fitness - excelResult.fitness).toFixed(2)}`);
  console.log(`Hard Violations:     ${String(excelResult.hardViolations).padEnd(12)} ${String(dbResult.hardViolations).padEnd(12)} ${dbResult.hardViolations - excelResult.hardViolations}`);
  console.log(`Soft Violations:     ${String(excelResult.softViolations).padEnd(12)} ${String(dbResult.softViolations).padEnd(12)} ${dbResult.softViolations - excelResult.softViolations}`);
  console.log(`Initial Placed:      ${String(excelResult.initialPlaced).padEnd(12)} ${String(dbResult.initialPlaced).padEnd(12)} ${dbResult.initialPlaced - excelResult.initialPlaced}`);
  console.log(`Execution Time:      ${(excelResult.executionTime/1000).toFixed(2) + 's'.padEnd(10)} ${(dbResult.executionTime/1000).toFixed(2) + 's'.padEnd(10)} ${((dbResult.executionTime - excelResult.executionTime)/1000).toFixed(2)}s`);
  
  // 6. Summary
  console.log('\n' + '='.repeat(70));
  console.log('  SUMMARY');
  console.log('='.repeat(70));
  
  if (excelResult.softViolations < dbResult.softViolations) {
    const diff = dbResult.softViolations - excelResult.softViolations;
    const pct = ((diff / excelResult.softViolations) * 100).toFixed(1);
    console.log(`❌ Database result is WORSE by ${diff} soft violations (${pct}%)`);
  } else if (dbResult.softViolations < excelResult.softViolations) {
    console.log(`✅ Database result is BETTER by ${excelResult.softViolations - dbResult.softViolations} soft violations`);
  } else {
    console.log(`✅ Results are EQUAL`);
  }
  
  // 7. Save detailed comparison
  const comparison = {
    timestamp: new Date().toISOString(),
    excel: excelResult,
    database: dbResult,
    dataComparison: {
      classes: { excel: excelRaw.classes.length, db: dbTransformed.classes.length },
      lecturers: { excel: excelRaw.lecturers.length, db: dbTransformed.lecturers.length },
      rooms: { excel: excelRaw.rooms.length, db: dbTransformed.rooms.length },
    }
  };
  
  fs.writeFileSync('debug-comparison.json', JSON.stringify(comparison, null, 2));
  console.log(`\n💾 Detailed comparison saved to: debug-comparison.json`);
}

main().catch(console.error);
