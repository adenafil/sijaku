import { ActivityType } from '@sijaku/database';
import {
  buildCourseLabel,
  buildLecturerLabel,
  buildRoomLabel,
  isEmptyObject,
  pickChangedFields,
  roomTypeToReadable,
} from '../activity-log.helpers';
import {
  ActivityActionKind,
  CourseActivitySnapshot,
  LecturerActivitySnapshot,
  RoomActivitySnapshot,
} from './activity-log.types';

/**
 * Builds course audit payloads with stable entity labels, details, and changed
 * fields for update events.
 */
export function buildCourseActivityPayload(
  action: ActivityActionKind,
  before: CourseActivitySnapshot | null,
  after: CourseActivitySnapshot | null,
  actorName: string | null,
) {
  const source = after ?? before;
  if (!source) return null;

  const entityLabel = buildCourseLabel(source);
  const details = {
    prodi: source.prodi?.name,
    sks: source.sks,
    lecturers:
      source.lecturers?.map((item) => buildLecturerLabel(item.lecturer)) ?? [],
  };
  const descriptionPrefix =
    action === 'create'
      ? 'Course created'
      : action === 'update'
        ? 'Course updated'
        : 'Course deleted';
  const changed =
    action === 'update' && before && after
      ? pickChangedFields(
          {
            code: before.code,
            name: before.name,
            kelas: before.kelas,
            prodi: before.prodi?.name,
            sks: before.sks,
            lecturers:
              before.lecturers?.map((item) =>
                buildLecturerLabel(item.lecturer),
              ) ?? [],
          },
          {
            code: after.code,
            name: after.name,
            kelas: after.kelas,
            prodi: after.prodi?.name,
            sks: after.sks,
            lecturers:
              after.lecturers?.map((item) =>
                buildLecturerLabel(item.lecturer),
              ) ?? [],
          },
          ['code', 'name', 'kelas', 'prodi', 'sks', 'lecturers'],
        )
      : { before: undefined, after: undefined };

  return {
    type:
      action === 'create'
        ? ActivityType.COURSE_CREATED
        : action === 'update'
          ? ActivityType.COURSE_UPDATED
          : ActivityType.COURSE_DELETED,
    description: `${descriptionPrefix}: ${entityLabel}`,
    metadata: {
      entityType: 'course',
      entityId: source.id,
      entityLabel,
      action,
      actorName,
      details,
      before: isEmptyObject(changed.before) ? undefined : changed.before,
      after: isEmptyObject(changed.after) ? undefined : changed.after,
    },
  };
}

/**
 * Builds lecturer audit payloads with the subset of fields used by the current
 * audit log contract.
 */
export function buildLecturerActivityPayload(
  action: ActivityActionKind,
  before: LecturerActivitySnapshot | null,
  after: LecturerActivitySnapshot | null,
  actorName: string | null,
) {
  const source = after ?? before;
  if (!source) return null;

  const entityLabel = buildLecturerLabel(source);
  const details = {
    prodi: source.prodi?.name,
    preferredRoom: source.preferredRoom,
    maxDailyPeriods: source.maxDailyPeriods,
  };
  const changed =
    action === 'update' && before && after
      ? pickChangedFields(
          {
            code: before.code,
            name: before.name,
            prodi: before.prodi?.name,
            preferredRoom: before.preferredRoom,
            maxDailyPeriods: before.maxDailyPeriods,
          },
          {
            code: after.code,
            name: after.name,
            prodi: after.prodi?.name,
            preferredRoom: after.preferredRoom,
            maxDailyPeriods: after.maxDailyPeriods,
          },
          ['code', 'name', 'prodi', 'preferredRoom', 'maxDailyPeriods'],
        )
      : { before: undefined, after: undefined };

  return {
    type:
      action === 'create'
        ? ActivityType.LECTURER_CREATED
        : action === 'update'
          ? ActivityType.LECTURER_UPDATED
          : ActivityType.LECTURER_DELETED,
    description: `Lecturer ${action === 'create' ? 'created' : action === 'update' ? 'updated' : 'deleted'}: ${entityLabel}`,
    metadata: {
      entityType: 'lecturer',
      entityId: source.id,
      entityLabel,
      action,
      actorName,
      details,
      before: isEmptyObject(changed.before) ? undefined : changed.before,
      after: isEmptyObject(changed.after) ? undefined : changed.after,
    },
  };
}

/**
 * Builds room audit payloads and normalizes enum-like room types to the same
 * readable labels used by prior middleware behavior.
 */
export function buildRoomActivityPayload(
  action: ActivityActionKind,
  before: RoomActivitySnapshot | null,
  after: RoomActivitySnapshot | null,
  actorName: string | null,
) {
  const source = after ?? before;
  if (!source) return null;

  const entityLabel = buildRoomLabel(source);
  const details = {
    type: roomTypeToReadable(source.type),
    capacity: source.capacity,
  };
  const changed =
    action === 'update' && before && after
      ? pickChangedFields(
          {
            code: before.code,
            name: before.name,
            type: roomTypeToReadable(before.type),
            capacity: before.capacity,
          },
          {
            code: after.code,
            name: after.name,
            type: roomTypeToReadable(after.type),
            capacity: after.capacity,
          },
          ['code', 'name', 'type', 'capacity'],
        )
      : { before: undefined, after: undefined };

  return {
    type:
      action === 'create'
        ? ActivityType.ROOM_CREATED
        : action === 'update'
          ? ActivityType.ROOM_UPDATED
          : ActivityType.ROOM_DELETED,
    description: `Room ${action === 'create' ? 'created' : action === 'update' ? 'updated' : 'deleted'}: ${entityLabel}`,
    metadata: {
      entityType: 'room',
      entityId: source.id,
      entityLabel,
      action,
      actorName,
      details,
      before: isEmptyObject(changed.before) ? undefined : changed.before,
      after: isEmptyObject(changed.after) ? undefined : changed.after,
    },
  };
}
