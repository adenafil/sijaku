/**
 * Debug: Compare scheduled classes between Excel and DB
 * Run: bun run src/debug/compare-scheduled.ts
 */

import { loadDataFromExcel } from '../data/index.js';
import { getOptimizationData } from '../database/index.js';
import { generateInitialSolution } from '../utils/initial-solution.js';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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
  console.log('  COMPARING SCHEDULED CLASSES');
  console.log('='.repeat(70));
  
  // Load both datasets
  const excelPath = resolve(workerSrcDir, 'data_uisi.xlsx');
  const excelRaw = loadDataFromExcel(excelPath);
  const dbRaw = await getOptimizationData();
  const dbTransformed = {
    classes: transformCoursesData(dbRaw.courses),
    lecturers: transformLecturersData(dbRaw.lecturers),
    rooms: dbRaw.rooms.map((r: any) => ({ Code: r.code, Name: r.name, Type: r.type, Capacity: r.capacity })),
  };
  
  console.log('\n📊 Data counts:');
  console.log(`  Excel: ${excelRaw.classes.length} classes, ${excelRaw.lecturers.length} lecturers`);
  console.log(`  DB:    ${dbTransformed.classes.length} classes, ${dbTransformed.lecturers.length} lecturers`);
  
  // Find missing in DB
  const excelClassCodes = new Set(excelRaw.classes.map((c: any) => c.Kode_Matakuliah));
  const dbClassCodes = new Set(dbTransformed.classes.map((c: any) => c.Kode_Matakuliah));
  const missingInDb = [...excelClassCodes].filter(code => !dbClassCodes.has(code));
  
  console.log(`\n❌ Classes missing in DB (${missingInDb.length}):`);
  missingInDb.forEach(code => {
    const cls = excelRaw.classes.find((c: any) => c.Kode_Matakuliah === code);
    console.log(`   - ${code}: ${cls?.Mata_Kuliah} (Prodi: ${cls?.Prodi}, Kelas: ${cls?.Kelas})`);
  });
  
  // Find missing lecturer
  const excelLecturerCodes = new Set(excelRaw.lecturers.map((l: any) => l.Code));
  const dbLecturerCodes = new Set(dbTransformed.lecturers.map((l: any) => l.Code));
  const missingLecturer = [...excelLecturerCodes].filter(code => !dbLecturerCodes.has(code));
  
  console.log(`\n❌ Lecturers missing in DB (${missingLecturer.length}):`);
  missingLecturer.forEach(code => {
    const lec = excelRaw.lecturers.find((l: any) => l.Code === code);
    console.log(`   - ${code}: ${lec?.Name}`);
  });
  
  // Generate initial solutions
  console.log('\n🏗️  Generating initial solutions...');
  
  // Run multiple times to check randomization effect
  const seeds = [1, 2, 3];
  
  for (const seed of seeds) {
    console.log(`\n--- Run with seed ${seed} ---`);
    
    const excelInitial = generateInitialSolution(excelRaw, { randomize: true, seed });
    const dbInitial = generateInitialSolution(dbTransformed, { randomize: true, seed });
    
    // Get only successfully placed classes
    const excelPlacedClasses = excelInitial.schedule.map((s: any) => s.classId);
    const dbPlacedClasses = dbInitial.schedule.map((s: any) => s.classId);
    
    console.log(`  Excel placed: ${excelPlacedClasses.length} classes`);
    console.log(`  DB placed: ${dbPlacedClasses.length} classes`);
    
    // Check if the same classes are placed
    const excelSet = new Set(excelPlacedClasses);
    const dbSet = new Set(dbPlacedClasses);
    
    const onlyInExcel = [...excelSet].filter(c => !dbSet.has(c));
    const onlyInDb = [...dbSet].filter(c => !excelSet.has(c));
    
    if (onlyInExcel.length > 0) {
      console.log(`  ⚠️  Only in Excel (${onlyInExcel.length}): ${onlyInExcel.slice(0, 5).join(', ')}...`);
    }
    if (onlyInDb.length > 0) {
      console.log(`  ⚠️  Only in DB (${onlyInDb.length}): ${onlyInDb.slice(0, 5).join(', ')}...`);
    }
    
    if (onlyInExcel.length === 0 && onlyInDb.length === 0) {
      console.log(`  ✅ Same classes scheduled!`);
    }
    
    // Check order
    let orderDiff = 0;
    const minLen = Math.min(excelPlacedClasses.length, dbPlacedClasses.length);
    for (let i = 0; i < minLen; i++) {
      if (excelPlacedClasses[i] !== dbPlacedClasses[i]) {
        orderDiff++;
      }
    }
    console.log(`  Order differences: ${orderDiff}/${minLen}`);
  }
  
  // Check lecturer assignments
  console.log('\n👥 Checking lecturer assignments...');
  
  // Sample a few classes and compare
  const sampleClasses = excelRaw.classes.slice(0, 5);
  for (const excelClass of sampleClasses) {
    const dbClass = dbTransformed.classes.find((c: any) => c.Kode_Matakuliah === excelClass.Kode_Matakuliah);
    if (dbClass) {
      console.log(`\n  ${excelClass.Kode_Matakuliah}:`);
      console.log(`    Excel: D1=${excelClass.Kode_Dosen1}, D2=${excelClass.Kode_Dosen2}, Ext1=${excelClass.Kode_Dosen_Prodi_Lain1}, Ext2=${excelClass.Kode_Dosen_Prodi_Lain2}`);
      console.log(`    DB:    D1=${dbClass.Kode_Dosen1}, D2=${dbClass.Kode_Dosen2}, Ext1=${dbClass.Kode_Dosen_Prodi_Lain1}, Ext2=${dbClass.Kode_Dosen_Prodi_Lain2}`);
      
      const same = 
        excelClass.Kode_Dosen1 === dbClass.Kode_Dosen1 &&
        excelClass.Kode_Dosen2 === dbClass.Kode_Dosen2 &&
        excelClass.Kode_Dosen_Prodi_Lain1 === dbClass.Kode_Dosen_Prodi_Lain1 &&
        excelClass.Kode_Dosen_Prodi_Lain2 === dbClass.Kode_Dosen_Prodi_Lain2;
      
      if (!same) {
        console.log(`    ⚠️  DIFFERENT!`);
      }
    }
  }
}

main().catch(console.error);
