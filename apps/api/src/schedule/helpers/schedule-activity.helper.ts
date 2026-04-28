import { DayOfWeek } from '@sijaku/database';
import {
  ActivityMetadataShape,
  buildRoomLabel,
  buildScheduleLabel,
  dayToReadable,
  isEmptyObject,
  pickChangedFields,
  scheduleTimeRange,
} from '../../common/activity-log.helpers';

type ScheduleActivityInput = {
  id: string;
  day: DayOfWeek;
  startSlot: number;
  duration: number;
  optimizationId?: string | null;
  roomId?: string | null;
  lecturerId?: string | null;
  course: {
    code?: string | null;
    name?: string | null;
    kelas?: string | null;
  };
  room: {
    code?: string | null;
    name?: string | null;
  };
};

export type ScheduleActivityPayload = {
  description: string;
  metadata: ActivityMetadataShape;
};

export function buildScheduleCreatedActivity(
  schedule: ScheduleActivityInput,
  actor?: { actorName?: string | null },
): ScheduleActivityPayload {
  return buildScheduleCreateDeleteActivity('create', schedule, actor);
}

export function buildScheduleDeletedActivity(
  schedule: ScheduleActivityInput,
  actor?: { actorName?: string | null },
): ScheduleActivityPayload {
  return buildScheduleCreateDeleteActivity('delete', schedule, actor);
}

export function buildScheduleUpdatedActivity(
  before: ScheduleActivityInput,
  after: ScheduleActivityInput,
  actor?: { actorName?: string | null },
): ScheduleActivityPayload {
  const beforeRoomLabel = buildRoomLabel(before.room);
  const afterRoomLabel = buildRoomLabel(after.room);
  const courseLabel = buildCourseLabel(after.course);
  const movementChanged =
    before.day !== after.day ||
    before.startSlot !== after.startSlot ||
    before.roomId !== after.roomId;
  const changed = pickChangedFields(
    {
      room: beforeRoomLabel,
      day: dayToReadable(before.day),
      time: scheduleTimeRange(before.startSlot, before.duration),
      lecturerId: before.lecturerId,
      duration: before.duration,
    },
    {
      room: afterRoomLabel,
      day: dayToReadable(after.day),
      time: scheduleTimeRange(after.startSlot, after.duration),
      lecturerId: after.lecturerId,
      duration: after.duration,
    },
    ['room', 'day', 'time', 'lecturerId', 'duration'],
  );
  const entityLabel = buildScheduleLabel({
    courseLabel,
    roomLabel: afterRoomLabel,
    day: after.day,
    startSlot: after.startSlot,
    duration: after.duration,
  });

  return {
    description: `Schedule updated: ${courseLabel}${movementChanged ? ` moved to ${afterRoomLabel} on ${dayToReadable(after.day)} ${scheduleTimeRange(after.startSlot, after.duration)}` : ''}`,
    metadata: {
      entityType: 'schedule',
      entityId: after.id,
      entityLabel,
      action: movementChanged ? 'move' : 'update',
      actorName: actor?.actorName ?? null,
      details: {
        course: courseLabel,
        room: afterRoomLabel,
        day: dayToReadable(after.day),
        time: scheduleTimeRange(after.startSlot, after.duration),
      },
      before: isEmptyObject(changed.before) ? undefined : changed.before,
      after: isEmptyObject(changed.after) ? undefined : changed.after,
    },
  };
}

function buildScheduleCreateDeleteActivity(
  action: 'create' | 'delete',
  schedule: ScheduleActivityInput,
  actor?: { actorName?: string | null },
): ScheduleActivityPayload {
  const courseLabel = buildCourseLabel(schedule.course);
  const roomLabel = buildRoomLabel(schedule.room);
  const entityLabel = buildScheduleLabel({
    courseLabel,
    roomLabel,
    day: schedule.day,
    startSlot: schedule.startSlot,
    duration: schedule.duration,
  });

  return {
    description: `Schedule ${action === 'create' ? 'created' : 'deleted'}: ${entityLabel}`,
    metadata: {
      entityType: 'schedule',
      entityId: schedule.id,
      entityLabel,
      action,
      actorName: actor?.actorName ?? null,
      details: {
        course: courseLabel,
        room: roomLabel,
        day: dayToReadable(schedule.day),
        time: scheduleTimeRange(schedule.startSlot, schedule.duration),
        optimizationId: schedule.optimizationId ?? null,
      },
    },
  };
}

function buildCourseLabel(course: {
  code?: string | null;
  name?: string | null;
  kelas?: string | null;
}) {
  return `${course.code} ${course.name} (${course.kelas})`;
}
