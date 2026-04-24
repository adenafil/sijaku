/**
 * Debug: Compare initial states between Excel and DB
 * Run: bun run src/debug/compare-initial.ts
 */

import { loadDataFromExcel } from '../data/index.js';
import { getOptimizationData } from '../database/index.js';
import { generateInitialSolution } from '../utils/initial-solution.js';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'fs';

const workerSrcDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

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

async function main() {
  console.log('='.repeat(70));
  console.log('  COMPARING INITIAL STATES');
  console.log('='.repeat(70));
  
  const SEED = 12345;
  
  // Load Excel data
  console.log('\n📂 Loading Excel data...');
  const excelPath = resolve(workerSrcDir, 'data_uisi.xlsx');
  const excelRaw = loadDataFromExcel(excelPath);
  
  // Filter Excel data and normalize prodi to uppercase
  const excelValidClasses = excelRaw.classes
    .filter((cls: any) => {
      const hasLecturer = cls.Kode_Dosen1 || cls.Kode_Dosen2 || 
                          cls.Kode_Dosen_Prodi_Lain1 || cls.Kode_Dosen_Prodi_Lain2;
      return hasLecturer;
    })
    .map((cls: any) => ({
      ...cls,
      Prodi: cls.Prodi?.toUpperCase() || 'UNKNOWN'
    }));
  
  const excelData = {
    ...excelRaw,
    classes: excelValidClasses
  };
  
  console.log(`✅ Excel: ${excelData.classes.length} classes, ${excelData.lecturers.length} lecturers`);
  
  // Load DB data
  console.log('\n📂 Loading DB data...');
  const dbRaw = await getOptimizationData();
  const dbData = {
    classes: transformCoursesData(dbRaw.courses),
    lecturers: transformLecturersData(dbRaw.lecturers),
    rooms: dbRaw.rooms.map((r: any) => ({ 
      Code: r.code, 
      Name: r.name, 
      Type: r.type === 'LAB_MULTIMEDIA' ? 'Lab Multimedia' : 'theory', 
      Capacity: r.capacity 
    })),
  };
  
  console.log(`✅ DB: ${dbData.classes.length} classes, ${dbData.lecturers.length} lecturers`);
  
  // Generate initial solutions with same seed
  console.log(`\n🏗️  Generating initial solutions with seed ${SEED}...`);
  
  console.log('\n--- Excel ---');
  const excelInitial = generateInitialSolution(excelData, { randomize: true, seed: SEED });
  
  console.log('\n--- Database ---');
  const dbInitial = generateInitialSolution(dbData, { randomize: true, seed: SEED });
  
  // Save initial states for comparison
  fs.writeFileSync('initial-excel.json', JSON.stringify(excelInitial.schedule, null, 2));
  fs.writeFileSync('initial-db.json', JSON.stringify(dbInitial.schedule, null, 2));
  
  // Compare orders
  console.log('\n' + '='.repeat(70));
  console.log('  COMPARING ORDERS');
  console.log('='.repeat(70));
  
  const excelOrder = excelInitial.schedule.map((s: any) => s.classId);
  const dbOrder = dbInitial.schedule.map((s: any) => s.classId);
  
  console.log(`\nExcel scheduled: ${excelOrder.length} classes`);
  console.log(`DB scheduled: ${dbOrder.length} classes`);
  
  // Check if same classes
  const excelSet = new Set(excelOrder);
  const dbSet = new Set(dbOrder);
  
  const onlyInExcel = [...excelSet].filter(c => !dbSet.has(c));
  const onlyInDb = [...dbSet].filter(c => !excelSet.has(c));
  
  if (onlyInExcel.length > 0) {
    console.log(`\n❌ Only in Excel (${onlyInExcel.length}): ${onlyInExcel.slice(0, 5).join(', ')}...`);
  }
  if (onlyInDb.length > 0) {
    console.log(`\n❌ Only in DB (${onlyInDb.length}): ${onlyInDb.slice(0, 5).join(', ')}...`);
  }
  
  if (onlyInExcel.length === 0 && onlyInDb.length === 0) {
    console.log(`\n✅ Same classes scheduled!`);
  }
  
  // Check order differences
  let orderDiff = 0;
  const minLen = Math.min(excelOrder.length, dbOrder.length);
  for (let i = 0; i < minLen; i++) {
    if (excelOrder[i] !== dbOrder[i]) {
      orderDiff++;
      if (orderDiff <= 5) {
        console.log(`  Position ${i}: Excel=${excelOrder[i]}, DB=${dbOrder[i]}`);
      }
    }
  }
  console.log(`\nOrder differences: ${orderDiff}/${minLen}`);
  
  // Compare actual schedule data
  console.log('\n' + '='.repeat(70));
  console.log('  COMPARING SCHEDULE ENTRIES');
  console.log('='.repeat(70));
  
  let differences = 0;
  for (let i = 0; i < minLen; i++) {
    const excelEntry = excelInitial.schedule[i];
    const dbEntry = dbInitial.schedule[i];
    
    if (excelEntry.classId !== dbEntry.classId) {
      continue; // Already counted in order differences
    }
    
    // Compare key fields
    const fieldsToCompare = ['room', 'sks', 'participants', 'classType', 'prodi'];
    for (const field of fieldsToCompare) {
      if (JSON.stringify(excelEntry[field]) !== JSON.stringify(dbEntry[field])) {
        differences++;
        if (differences <= 5) {
          console.log(`\n  ${excelEntry.classId}.${field}:`);
          console.log(`    Excel: ${JSON.stringify(excelEntry[field])}`);
          console.log(`    DB:    ${JSON.stringify(dbEntry[field])}`);
        }
      }
    }
    
    // Compare lecturers
    const excelLecturers = excelEntry.lecturers.sort().join(',');
    const dbLecturers = dbEntry.lecturers.sort().join(',');
    if (excelLecturers !== dbLecturers) {
      differences++;
      if (differences <= 5) {
        console.log(`\n  ${excelEntry.classId}.lecturers:`);
        console.log(`    Excel: ${excelLecturers}`);
        console.log(`    DB:    ${dbLecturers}`);
      }
    }
  }
  
  console.log(`\nTotal data differences: ${differences}`);
  
  if (orderDiff === 0 && differences === 0) {
    console.log('\n✅ INITIAL STATES ARE IDENTICAL!');
  } else {
    console.log('\n❌ INITIAL STATES DIFFER');
    console.log(`   Order diffs: ${orderDiff}`);
    console.log(`   Data diffs: ${differences}`);
  }
  
  console.log('\n💾 Saved:');
  console.log('   - initial-excel.json');
  console.log('   - initial-db.json');
}

main().catch(console.error);
