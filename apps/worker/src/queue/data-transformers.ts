/**
 * Maps course rows from Prisma relations into the legacy Excel-like shape
 * consumed by the worker solver and constraints.
 */
export function transformCoursesData(courses: any[]) {
  console.log(`   📝 Transforming ${courses.length} courses...`);
  if (courses.length > 0) {
    console.log(`   📋 Sample course from DB:`, {
      id: courses[0].id,
      code: courses[0].code,
      name: courses[0].name,
      prodi: (courses[0].courseClasses ?? []).map((item: any) => item.prodi?.name).filter(Boolean).join(', '),
      lecturersCount: courses[0].lecturers?.length,
    });
  }

  return courses.map((course) => {
    const lecturers = course.lecturers || [];
    const courseClasses = [...(course.courseClasses ?? [])].sort(
      (left: any, right: any) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0),
    );
    const uniqueProdiNames = Array.from(
      new Map(
        courseClasses
          .filter((item: any) => item.prodi)
          .map((item: any) => [item.prodi.id, item.prodi.name]),
      ).values(),
    );
    const orderedLecturers = [...lecturers].sort(
      (left: any, right: any) => (left.position ?? 0) - (right.position ?? 0),
    );

    return {
      Prodi: (uniqueProdiNames.join(', ') || 'Unknown').toUpperCase(),
      Kelas: courseClasses.map((item: any) => item.className).join(', ') || course.kelas || 'A',
      Kode_Matakuliah: course.code,
      Mata_Kuliah: course.name,
      SKS: course.sks,
      Jenis: course.jenis,
      Peserta: course.peserta,
      Lecturers: orderedLecturers
        .map((assignment: any) => assignment.lecturer?.code)
        .filter(Boolean)
        .join(', '),
      Class_Type: course.classType?.toLowerCase() || 'pagi',
      should_on_the_lab: course.shouldOnTheLab ? 'yes' : 'no',
      rooms:
        [...(course.rooms ?? [])]
          .map((assignment: any) => assignment.room?.code)
          .filter(Boolean)
          .join(', ') || '',
      _id: course.id,
      _prodiIds: courseClasses.map((item: any) => item.prodiId),
    };
  });
}

/**
 * Maps Prisma room rows to solver room records, preserving room code and
 * capacity semantics used by room constraints.
 */
export function transformRoomsData(rooms: any[]) {
  return rooms.map((room) => ({
    Code: room.code,
    Name: room.name,
    Type: room.type === 'LAB_MULTIMEDIA' ? 'Lab Multimedia' : 'theory',
    Capacity: room.capacity,
    Location: room.location,
    _id: room.id,
    _isActive: room.isActive,
  }));
}

const SLOT_TIME_RANGES = [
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

export function slotToStartTimeLabel(slot: number) {
  return SLOT_TIME_RANGES[slot - 1]?.start ?? SLOT_TIME_RANGES[0].start;
}

export function slotToEndTimeLabel(slot: number) {
  return SLOT_TIME_RANGES[slot - 1]?.end ?? SLOT_TIME_RANGES[0].end;
}

/**
 * Maps Prisma lecturer rows into solver preference fields, including preferred
 * time windows and research days used by soft constraints.
 */
export function transformLecturersData(lecturers: any[]) {
  return lecturers.map((lecturer) => {
    const unavailabilities = lecturer.unavailabilities || [];
    const unavailabilityStr = unavailabilities
      .map((pt: any) => {
        const dayName = pt.day.charAt(0) + pt.day.slice(1).toLowerCase();
        return `${slotToStartTimeLabel(pt.startSlot)} - ${slotToEndTimeLabel(pt.endSlot)} ${dayName}`;
      })
      .join(', ');

    return {
      'Prodi Code': lecturer.prodi?.code || 'UNK',
      Code: lecturer.code,
      Name: lecturer.name,
      Unavailability: unavailabilityStr,
      _id: lecturer.id,
      _prodiId: lecturer.prodiId,
    };
  });
}
