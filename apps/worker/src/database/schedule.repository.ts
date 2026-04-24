import { getPrismaClient } from './client.js';

/**
 * Save schedule entries from optimization result
 * Note: courseId, lecturerId, roomId are codes (strings), not database UUIDs
 */
export async function saveScheduleEntries(
  optimizationId: string,
  entries: Array<{
    courseId: string;   // This is actually the course code
    className?: string; // The class like "IF-1A" or "IF-1A, IF-1B"
    lecturerId: string; // This is actually the lecturer code
    roomId: string;     // This is actually the room code
    day: string;
    startSlot: number;
    duration: number;
    startTime?: string;  // Format: "07:30"
    endTime?: string;    // Format: "09:10"
  }>
) {
  const prisma = await getPrismaClient();

  console.log(`\n📊 [saveScheduleEntries] Starting with ${entries.length} entries`);

  // First delete existing optimized schedules if any
  const deleted = await prisma.scheduleEntry.deleteMany({
    where: {
      isOptimized: true,
      optimizationId,
    },
  });
  console.log(`🗑️  Deleted ${deleted.count} existing optimized schedules for ${optimizationId}`);

  // Lookup IDs from codes
  const courseCodes = [...new Set(entries.map(e => e.courseId))];
  const lecturerCodes = [...new Set(entries.map(e => e.lecturerId))];
  const roomCodes = [...new Set(entries.map(e => e.roomId))];

  console.log(`🔍 Looking up ${courseCodes.length} unique courses, ${lecturerCodes.length} lecturers, ${roomCodes.length} rooms`);

  // Log some sample codes for debugging
  console.log(`📋 Sample course codes: ${courseCodes.slice(0, 5).join(', ')}${courseCodes.length > 5 ? '...' : ''}`);
  console.log(`📋 Sample lecturer codes: ${lecturerCodes.slice(0, 5).join(', ')}${lecturerCodes.length > 5 ? '...' : ''}`);
  console.log(`📋 Sample room codes: ${roomCodes.slice(0, 5).join(', ')}${roomCodes.length > 5 ? '...' : ''}`);

  const [courses, lecturers, rooms] = await Promise.all([
    prisma.course.findMany({
      where: { code: { in: courseCodes } },
      select: { id: true, code: true, name: true, kelas: true }
    }),
    prisma.lecturer.findMany({
      where: { code: { in: lecturerCodes } },
      select: { id: true, code: true, name: true }
    }),
    prisma.room.findMany({
      where: { code: { in: roomCodes } },
      select: { id: true, code: true, name: true }
    }),
  ]);

  console.log(`✅ Found in database: ${courses.length}/${courseCodes.length} courses, ${lecturers.length}/${lecturerCodes.length} lecturers, ${rooms.length}/${roomCodes.length} rooms`);

  // Log duplicate course codes
  const codeCount = new Map<string, number>();
  courses.forEach(c => {
    codeCount.set(c.code, (codeCount.get(c.code) || 0) + 1);
  });
  const duplicates = Array.from(codeCount.entries()).filter(([code, count]) => count > 1);
  if (duplicates.length > 0) {
    console.log(`⚠️  Found ${duplicates.length} course codes with multiple classes:`);
    duplicates.forEach(([code, count]) => {
      const classes = courses.filter(c => c.code === code).map(c => c.kelas);
      console.log(`   - ${code}: ${count} entries (${classes.join(', ')})`);
    });
  }

  // Create lookup maps - use composite key for courses (code + class)
  const courseMap = new Map<string, string>();
  courses.forEach(c => {
    // Store by code only (for backward compatibility)
    courseMap.set(c.code, c.id);
    // Store by composite key (code + kelas) for specific matching
    const compositeKey = `${c.code}:${c.kelas}`;
    courseMap.set(compositeKey, c.id);
    // Also handle "IF-1A, IF-1B" format by creating entries for each class
    if (c.kelas && c.kelas.includes(',')) {
      c.kelas.split(',').forEach(k => {
        const singleClassKey = `${c.code}:${k.trim()}`;
        courseMap.set(singleClassKey, c.id);
      });
    }
  });

  const lecturerMap = new Map(lecturers.map(l => [l.code, l.id]));
  const roomMap = new Map(rooms.map(r => [r.code, r.id]));

  // Track invalid entries for reporting
  const invalidEntries: Array<{
    entry: typeof entries[0];
    reasons: string[];
  }> = [];

  // Filter out entries that don't have valid IDs
  // Use composite key (courseCode:className) for more precise matching
  const validEntries = entries.filter(entry => {
    // Try composite key first (code + class), fallback to code only
    const compositeKey = entry.className ? `${entry.courseId}:${entry.className}` : null;
    const hasCourse = compositeKey ? courseMap.has(compositeKey) || courseMap.has(entry.courseId) : courseMap.has(entry.courseId);
    const hasLecturer = lecturerMap.has(entry.lecturerId);
    const hasRoom = roomMap.has(entry.roomId);

    if (!hasCourse || !hasLecturer || !hasRoom) {
      const reasons: string[] = [];
      if (!hasCourse) reasons.push(`course "${entry.courseId}" (class: "${entry.className}") not found`);
      if (!hasLecturer) reasons.push(`lecturer "${entry.lecturerId}" not found (empty=${entry.lecturerId === ''})`);
      if (!hasRoom) reasons.push(`room "${entry.roomId}" not found`);

      invalidEntries.push({ entry, reasons });

      if (!hasCourse) console.warn(`⚠️  Course not found: "${entry.courseId}" (class: "${entry.className}")`);
      if (!hasLecturer) console.warn(`⚠️  Lecturer not found: "${entry.lecturerId}" (empty=${entry.lecturerId === ''})`);
      if (!hasRoom) console.warn(`⚠️  Room not found: ${entry.roomId}`);
    }

    return hasCourse && hasLecturer && hasRoom;
  });

  // Print detailed report
  console.log(`\n📈 [saveScheduleEntries] VALIDATION REPORT:`);
  console.log(`   Total entries received: ${entries.length}`);
  console.log(`   Valid entries: ${validEntries.length}`);
  console.log(`   Invalid entries: ${invalidEntries.length}`);

  if (invalidEntries.length > 0) {
    console.log(`\n❌ INVALID ENTRIES BREAKDOWN:`);
    // Group by reason
    const missingCourses = invalidEntries.filter(e => !courseMap.has(e.entry.courseId));
    const missingLecturers = invalidEntries.filter(e => !lecturerMap.has(e.entry.lecturerId));
    const missingRooms = invalidEntries.filter(e => !roomMap.has(e.entry.roomId));

    console.log(`   - Missing courses: ${missingCourses.length} entries`);
    console.log(`   - Missing lecturers: ${missingLecturers.length} entries (including empty strings)`);
    console.log(`   - Missing rooms: ${missingRooms.length} entries`);

    // Show sample invalid entries
    console.log(`\n📝 Sample invalid entries (first 5):`);
    invalidEntries.slice(0, 5).forEach((item, idx) => {
      console.log(`   [${idx + 1}] Course: ${item.entry.courseId}, Lecturer: "${item.entry.lecturerId}", Room: ${item.entry.roomId}`);
      console.log(`       Reasons: ${item.reasons.join(', ')}`);
    });
  }

  console.log(`\n💾 Proceeding to save ${validEntries.length} valid entries...`);

  console.log(`📊 Valid entries to save: ${validEntries.length}/${entries.length}`);

  // Create new schedule entries with proper UUIDs AND original codes
  const result = await prisma.scheduleEntry.createMany({
    data: validEntries.map((entry) => {
      // Try composite key first, fallback to code only
      const compositeKey = entry.className ? `${entry.courseId}:${entry.className}` : null;
      const courseUuid = compositeKey ? (courseMap.get(compositeKey) || courseMap.get(entry.courseId)!) : courseMap.get(entry.courseId)!;

      return {
        courseId: courseUuid,
        courseCode: entry.courseId,  // Store original code from Excel/JSON
        lecturerId: lecturerMap.get(entry.lecturerId)!,
        lecturerCode: entry.lecturerId,  // Store original code
        roomId: roomMap.get(entry.roomId)!,
        roomCode: entry.roomId,  // Store original code
        day: entry.day as any,
        startSlot: entry.startSlot,
        duration: entry.duration,
        startTime: entry.startTime,
        endTime: entry.endTime,
        isOptimized: true,
        isManualEdit: false,
        optimizationId,
      };
    }),
    skipDuplicates: true,
  });

  console.log(`✅ Saved ${result.count} schedule entries to database`);

  // Return both the result and validation report
  return {
    result,
    validationReport: {
      totalReceived: entries.length,
      validCount: validEntries.length,
      invalidCount: invalidEntries.length,
      savedCount: result.count,
      missingCourses: invalidEntries.filter(e => {
        const compositeKey = e.entry.className ? `${e.entry.courseId}:${e.entry.className}` : null;
        return compositeKey ? !courseMap.has(compositeKey) && !courseMap.has(e.entry.courseId) : !courseMap.has(e.entry.courseId);
      }).length,
      missingLecturers: invalidEntries.filter(e => !lecturerMap.has(e.entry.lecturerId)).length,
      missingRooms: invalidEntries.filter(e => !roomMap.has(e.entry.roomId)).length,
      sampleInvalidEntries: invalidEntries.slice(0, 10).map(e => ({
        courseId: e.entry.courseId,
        className: e.entry.className,
        lecturerId: e.entry.lecturerId,
        roomId: e.entry.roomId,
        reasons: e.reasons,
      })),
    },
  };
}
