import { buildRoomLabel, buildScheduleLabel, scheduleTimeRange } from '../../common/activity-log.helpers';
import type { ValidateScheduleWithWorkerDto } from '../dto/schedule.dto';

type BulkScheduleBeforeEntry = {
  id: string;
  day: string;
  startSlot: number;
  duration: number;
  roomId: string;
  course: { code: string; name: string; kelas: string };
  room: { code?: string | null; name?: string | null };
};

type BulkScheduleChangeLog = {
  action: string;
  scheduleId?: string | null;
  label?: string | null;
};

export function summarizeBulkScheduleChanges(changes: BulkScheduleChangeLog[]) {
  const summary = changes.reduce(
    (acc, change) => {
      acc[change.action] = (acc[change.action] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );
  const summaryParts = [
    summary.move ? `${summary.move} moved` : null,
    summary.update ? `${summary.update} updated` : null,
    summary.delete ? `${summary.delete} deleted` : null,
    summary.create ? `${summary.create} created` : null,
  ].filter(Boolean);

  return { summary, summaryParts };
}

/**
 * Builds concise audit-log labels for persisted draft schedule changes,
 * distinguishing movement changes from non-positional updates.
 */
export function buildBulkScheduleChangeLog(
  dto: ValidateScheduleWithWorkerDto,
  beforeEntries: BulkScheduleBeforeEntry[],
) {
  const changes = dto.changes.map((change) => {
    if (change.action === 'delete') {
      const previous = beforeEntries.find((entry) => entry.id === change.scheduleId);
      return {
        action: 'delete',
        scheduleId: change.scheduleId,
        label: previous
          ? buildScheduleLabel({
              courseLabel: `${previous.course.code} ${previous.course.name} (${previous.course.kelas})`,
              roomLabel: buildRoomLabel(previous.room),
              day: previous.day,
              startSlot: previous.startSlot,
              duration: previous.duration,
            })
          : change.scheduleId,
      };
    }

    if (change.action === 'create') {
      return {
        action: 'create',
        scheduleId: null,
        label: `${change.data?.courseId ?? '-'} -> ${change.data?.roomId ?? '-'} ${change.data?.day ?? '-'} ${scheduleTimeRange(change.data?.startSlot, change.data?.duration)}`,
      };
    }

    const previous = beforeEntries.find((entry) => entry.id === change.scheduleId);
    const nextDay = change.data?.day ?? previous?.day;
    const nextStartSlot = change.data?.startSlot ?? previous?.startSlot;
    const nextDuration = change.data?.duration ?? previous?.duration;
    const nextRoomId = change.data?.roomId ?? previous?.roomId;
    const movementChanged =
      previous &&
      (nextDay !== previous.day ||
        nextStartSlot !== previous.startSlot ||
        nextRoomId !== previous.roomId);

    return {
      action: movementChanged ? 'move' : 'update',
      scheduleId: change.scheduleId,
      label: previous
        ? buildScheduleLabel({
            courseLabel: `${previous.course.code} ${previous.course.name} (${previous.course.kelas})`,
            roomLabel: buildRoomLabel(previous.room),
            day: nextDay,
            startSlot: nextStartSlot,
            duration: nextDuration,
          })
        : change.scheduleId,
    };
  });

  return {
    changes,
    ...summarizeBulkScheduleChanges(changes),
  };
}
