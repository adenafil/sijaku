import { ConflictDetail } from '../dto/schedule.dto';

export type ScheduleConflictEntry = {
  startSlot: number;
  duration: number;
};

export type LecturerConflictEntry = ScheduleConflictEntry & {
  course: {
    code: string;
    name: string;
    kelas: string;
  };
  room: {
    code: string;
  };
};

export type RoomConflictEntry = ScheduleConflictEntry & {
  course: {
    code: string;
    name: string;
    kelas: string;
  };
  lecturer: {
    name: string;
  };
};

export type ProdiConflictEntry = ScheduleConflictEntry & {
  course: {
    code: string;
    name: string;
    kelas: string;
    programStudis: Array<{
      name: string;
    }>;
  };
};

export function findLecturerConflicts<T extends LecturerConflictEntry>(
  entries: T[],
  requestedStartSlot: number,
  requestedEndSlot: number,
): ConflictDetail[] {
  return findOverlappingEntries(entries, requestedStartSlot, requestedEndSlot).map(
    (entry) => buildConflictDetail('LECTURER', entry),
  );
}

export function findRoomConflicts<T extends RoomConflictEntry>(
  entries: T[],
  requestedStartSlot: number,
  requestedEndSlot: number,
): ConflictDetail[] {
  return findOverlappingEntries(entries, requestedStartSlot, requestedEndSlot).map(
    (entry) => buildConflictDetail('ROOM', entry),
  );
}

export function findProdiConflicts<T extends ProdiConflictEntry>(
  entries: T[],
  requestedStartSlot: number,
  requestedEndSlot: number,
): ConflictDetail[] {
  return findOverlappingEntries(entries, requestedStartSlot, requestedEndSlot).map(
    (entry) => buildConflictDetail('PRODI', entry),
  );
}

/**
 * Builds API conflict details after the service has fetched candidate rows.
 * Candidate rows are rechecked for real time overlap because DB filtering is
 * intentionally broad and preserves the existing schedule conflict behavior.
 */
export function buildConflictDetail(
  type: 'LECTURER',
  entry: LecturerConflictEntry,
): ConflictDetail;
export function buildConflictDetail(
  type: 'ROOM',
  entry: RoomConflictEntry,
): ConflictDetail;
export function buildConflictDetail(
  type: 'PRODI',
  entry: ProdiConflictEntry,
): ConflictDetail;
export function buildConflictDetail(
  type: 'LECTURER' | 'ROOM' | 'PRODI',
  entry: LecturerConflictEntry | RoomConflictEntry | ProdiConflictEntry,
): ConflictDetail {
  if (type === 'LECTURER') {
    const lecturerEntry = entry as LecturerConflictEntry;
    return {
      type,
      description: `Lecturer has conflict with ${lecturerEntry.course.code} - ${lecturerEntry.course.name} (${lecturerEntry.course.kelas}) in ${lecturerEntry.room.code}`,
      conflictingEntry: lecturerEntry,
    };
  }

  if (type === 'ROOM') {
    const roomEntry = entry as RoomConflictEntry;
    return {
      type,
      description: `Room has conflict with ${roomEntry.course.code} - ${roomEntry.course.name} (${roomEntry.course.kelas}) taught by ${roomEntry.lecturer.name}`,
      conflictingEntry: roomEntry,
    };
  }

  const prodiEntry = entry as ProdiConflictEntry;
  const prodiLabel = prodiEntry.course.programStudis.map((item) => item.name).join(', ');
  return {
    type,
    description: `Prodi ${prodiLabel} class ${prodiEntry.course.kelas} has conflict with ${prodiEntry.course.code} - ${prodiEntry.course.name}`,
    conflictingEntry: prodiEntry,
  };
}

function findOverlappingEntries<T extends ScheduleConflictEntry>(
  entries: T[],
  requestedStartSlot: number,
  requestedEndSlot: number,
): T[] {
  return entries.filter((entry) => {
    const entryEndSlot = entry.startSlot + entry.duration - 1;
    return entry.startSlot <= requestedEndSlot && entryEndSlot >= requestedStartSlot;
  });
}
