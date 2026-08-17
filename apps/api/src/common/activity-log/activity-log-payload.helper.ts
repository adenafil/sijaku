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
  ProgramStudiActivitySnapshot,
  RoomActivitySnapshot,
} from './activity-log.types';
import { getCourseProgramStudiLabel } from '../helpers/course-program-studi.helper';

/**
 * Builds the final activity-log payload for course actions.
 *
 * This helper converts raw course snapshots into the shape expected by
 * `ActivityLogService.logActivity(...)`:
 * - `type`: specific activity enum such as `COURSE_CREATED`
 * - `description`: one-line summary shown in the log
 * - `metadata`: structured information used by the UI or detail view
 *
 * `source = after ?? before` means:
 * - for `create` and `update`, use `after` as the main display source
 * - for `delete`, use `before` because the record no longer exists afterward
 *
 * The `changed.before` and `changed.after` sections are only populated for
 * `update`, because only update has both an old and a new snapshot to compare.
 *
 * @example
 * buildCourseActivityPayload(
 *   'update',
 *   {
 *     id: 'course-1',
 *     code: 'IF101',
 *     name: 'Algoritma',
 *     kelas: 'A',
 *     sks: 2,
 *     prodi: { id: 'p1', code: 'IF', name: 'Informatika' },
 *     lecturers: [],
 *   },
 *   {
 *     id: 'course-1',
 *     code: 'IF101',
 *     name: 'Algoritma Lanjut',
 *     kelas: 'A',
 *     sks: 3,
 *     prodi: { id: 'p1', code: 'IF', name: 'Informatika' },
 *     lecturers: [],
 *   },
 *   'Admin',
 * );
 * // {
 * //   type: ActivityType.COURSE_UPDATED,
 * //   description: 'Course updated: IF101 - Algoritma Lanjut - A',
 * //   metadata: {
 * //     entityType: 'course',
 * //     action: 'update',
 * //     before: { name: 'Algoritma', sks: 2 },
 * //     after: { name: 'Algoritma Lanjut', sks: 3 },
 * //     ...
 * //   }
 * // }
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
    prodi: getCourseProgramStudiLabel(source),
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
            prodi: getCourseProgramStudiLabel(before),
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
            prodi: getCourseProgramStudiLabel(after),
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
 * Builds the final activity-log payload for lecturer actions.
 *
 * The payload includes:
 * - a stable lecturer label for display
 * - `details` with the current lecturer summary
 * - `before/after` field diffs when the action is `update`
 *
 * Only the subset of fields relevant to the current audit-log contract is
 * compared and exposed. That keeps the log focused and avoids leaking the full
 * database row when it is not needed.
 *
 * @example
 * buildLecturerActivityPayload(
 *   'update',
 *   {
 *     id: 'lec-1',
 *     code: 'L001',
 *     name: 'Dr. Budi',
 *     prodi: { id: 'p1', code: 'IF', name: 'Informatika' },
 *   },
 *   {
 *     id: 'lec-1',
 *     code: 'L001',
 *     name: 'Dr. Budi',
 *     prodi: { id: 'p1', code: 'IF', name: 'Informatika' },
 *   },
 *   'Admin',
 * );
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
  };
  const changed =
    action === 'update' && before && after
      ? pickChangedFields(
          {
            code: before.code,
            name: before.name,
            prodi: before.prodi?.name,
          },
          {
            code: after.code,
            name: after.name,
            prodi: after.prodi?.name,
          },
          ['code', 'name', 'prodi'],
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
 * Builds the final activity-log payload for room actions.
 *
 * Room type values are normalized through `roomTypeToReadable(...)` before they
 * are put into `details` or compared in `before/after`. This is important so
 * the log stores the same human-readable value that users see in the UI, such
 * as `'Lab Multimedia'` instead of `'LAB_MULTIMEDIA'`.
 *
 * @example
 * buildRoomActivityPayload(
 *   'create',
 *   null,
 *   {
 *     id: 'room-1',
 *     code: 'LAB-1',
 *     name: 'Lab Dasar',
 *     type: 'LAB_MULTIMEDIA',
 *     capacity: 30,
 *   },
 *   'Admin',
 * );
 * // {
 * //   type: ActivityType.ROOM_CREATED,
 * //   description: 'Room created: LAB-1 - Lab Dasar',
 * //   metadata: {
 * //     details: { type: 'Lab Multimedia', capacity: 30 },
 * //     ...
 * //   }
 * // }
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
    location: source.location,
    type: roomTypeToReadable(source.type),
    capacity: source.capacity,
  };
  const changed =
    action === 'update' && before && after
      ? pickChangedFields(
          {
            code: before.code,
            name: before.name,
            location: before.location,
            type: roomTypeToReadable(before.type),
            capacity: before.capacity,
          },
          {
            code: after.code,
            name: after.name,
            location: after.location,
            type: roomTypeToReadable(after.type),
            capacity: after.capacity,
          },
          ['code', 'name', 'location', 'type', 'capacity'],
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

export function buildProgramStudiActivityPayload(
  action: ActivityActionKind,
  before: ProgramStudiActivitySnapshot | null,
  after: ProgramStudiActivitySnapshot | null,
  actorName: string | null,
) {
  const source = after ?? before;
  if (!source) return null;

  const entityLabel = [source.code, source.name].filter(Boolean).join(' - ');
  const changed =
    action === 'update' && before && after
      ? pickChangedFields(
          { code: before.code, name: before.name },
          { code: after.code, name: after.name },
          ['code', 'name'],
        )
      : { before: undefined, after: undefined };

  const actionLabel =
    action === 'create'
      ? 'created'
      : action === 'update'
        ? 'updated'
        : 'deleted';

  return {
    type:
      action === 'create'
        ? ActivityType.PROGRAM_STUDI_CREATED
        : action === 'update'
          ? ActivityType.PROGRAM_STUDI_UPDATED
          : ActivityType.PROGRAM_STUDI_DELETED,
    description: `Program Studi ${actionLabel}: ${entityLabel}`,
    metadata: {
      entityType: 'programStudi',
      entityId: source.id,
      entityLabel,
      action,
      actorName,
      before: isEmptyObject(changed.before) ? undefined : changed.before,
      after: isEmptyObject(changed.after) ? undefined : changed.after,
    },
  };
}
