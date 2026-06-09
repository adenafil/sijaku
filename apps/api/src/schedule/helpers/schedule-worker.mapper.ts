import { NotFoundException } from '@nestjs/common';
import { DayOfWeek } from '@sijaku/database';
import {
  calculateEndTimeWithBreaks,
  dayToEnglish,
  hasBreakOverlap,
  SLOT_TIME_RANGES,
  slotToEndTime,
  slotToTime,
} from '../../common/schedule-time';
import {
  ScheduleWorkerEntrySource,
  WorkerLecturer,
  WorkerLecturerPayload,
  WorkerMappingContext,
  WorkerRoom,
  WorkerRoomPayload,
  WorkerScheduleEntry,
  WorkerTimeSlot,
  WorkerValidationState,
} from '../types/schedule-worker.types';

/**
 * Builds the worker-compatible validation state used to compare baseline and
 * simulated schedules without changing persisted schedule entries.
 */
export function buildWorkerValidationState(
  entries: ScheduleWorkerEntrySource[],
  context: WorkerMappingContext,
): WorkerValidationState {
  return {
    schedule: mapEntriesToWorkerSchedule(entries, context),
    ...buildWorkerCommonState({
      rooms: context.rooms,
      lecturers: context.lecturers,
    }),
  };
}

/**
 * Maps backend schedule rows into the format expected by the worker package,
 * including the worker-facing `Unavailability` field and worker day labels.
 */
export function mapEntriesToWorkerSchedule(
  entries: ScheduleWorkerEntrySource[],
  context: WorkerMappingContext,
): WorkerScheduleEntry[] {
  const courseMap = new Map(context.courses.map((course) => [course.id, course]));
  const roomMap = new Map(context.rooms.map((room) => [room.id, room]));
  const lecturerMap = new Map(
    context.lecturers.map((lecturer) => [lecturer.id, lecturer]),
  );

  return entries.map((entry) => {
    const course = courseMap.get(entry.courseId);
    const room = roomMap.get(entry.roomId);
    const selectedLecturer = lecturerMap.get(entry.lecturerId);

    if (!course) {
      throw new NotFoundException(`Course ${entry.courseId} not found`);
    }
    if (!room) {
      throw new NotFoundException(`Room ${entry.roomId} not found`);
    }
    if (!selectedLecturer) {
      throw new NotFoundException(`Lecturer ${entry.lecturerId} not found`);
    }

    const startTime = entry.startTime || slotToTime(entry.startSlot);
    const endTime =
      entry.endTime || calculateEndTimeWithBreaks(startTime, entry.duration);
    const lecturersForClass =
      course.lecturers.length > 0
        ? course.lecturers.map((item) => item.lecturer.code)
        : [selectedLecturer.code];
    const orderedClasses = [...course.courseClasses].sort(
      (left, right) => left.sortOrder - right.sortOrder,
    );
    const classNames = orderedClasses.map((item) => item.className);
    const prodiNames = Array.from(
      new Map(
        orderedClasses.map((item) => [item.prodiId, item.prodi.name] as const),
      ).values(),
    );

    return {
      classId: course.code,
      className: course.name,
      class: classNames.length === 1 ? classNames[0] : classNames,
      prodi: prodiNames.length === 1 ? prodiNames[0] : prodiNames,
      lecturers: lecturersForClass,
      room: room.code,
      timeSlot: {
        day: dayToEnglish(entry.day),
        startTime,
        endTime,
        period: entry.startSlot,
      },
      sks: course.sks,
      needsLab: course.shouldOnTheLab,
      participants: course.peserta,
      classType: course.classType === 'SORE' ? 'sore' : 'pagi',
      prayerTimeAdded: hasBreakOverlap(startTime, endTime) ? 1 : 0,
      isOverflowToLab: false,
    };
  });
}

export function buildWorkerCommonState(input: {
  rooms: WorkerRoomPayload[];
  lecturers: WorkerLecturerPayload[];
}): Omit<WorkerValidationState, 'schedule'> {
  return {
    availableTimeSlots: generateWorkerTimeSlots(),
    rooms: input.rooms.map(buildWorkerRoomPayload),
    lecturers: input.lecturers.map(buildWorkerLecturerPayload),
  };
}

export function buildWorkerRoomPayload(room: WorkerRoomPayload): WorkerRoom {
  return {
    Code: room.code,
    Name: room.name,
    Location: room.location,
    Type: room.type,
    Capacity: room.capacity,
  };
}

export function buildWorkerLecturerPayload(
  lecturer: WorkerLecturerPayload,
): WorkerLecturer {
  return {
    'Prodi Code': lecturer.prodi?.code || '',
    Code: lecturer.code,
    Name: lecturer.name,
    Unavailability: buildUnavailabilityFromRanges(lecturer.unavailabilities),
  };
}

function generateWorkerTimeSlots(): WorkerTimeSlot[] {
  const slots: WorkerTimeSlot[] = [];
  const days = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ];

  for (const day of days) {
    for (let period = 1; period <= SLOT_TIME_RANGES.length; period++) {
      const startTime = slotToTime(period);
      const endTime = slotToEndTime(period);
      slots.push({ day, startTime, endTime, period });
    }
  }

  return slots;
}

function buildUnavailabilityFromRanges(
  unavailabilities: Array<{ day: DayOfWeek; startSlot: number; endSlot: number }> = [],
) {
  if (unavailabilities.length === 0) return '';

  return unavailabilities
    .map((item) => {
      const start = slotStartToDotTime(item.startSlot);
      const end = slotEndToDotTime(item.endSlot);
      const day = dayToEnglish(item.day).toLowerCase();
      return `${start} - ${end} ${day}`;
    })
    .join(', ');
}

function slotStartToDotTime(slot: number) {
  const hhmm = slotToTime(slot);
  return hhmm.replace(':', '.');
}

function slotEndToDotTime(slot: number) {
  if (slot === 12) {
    return '17.00';
  }

  const end = slotToEndTime(slot);
  return end.replace(':', '.');
}
