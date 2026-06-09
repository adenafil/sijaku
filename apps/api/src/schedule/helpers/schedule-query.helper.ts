import { Prisma } from '@sijaku/database';
import { ScheduleFiltersDto } from '../dto/schedule.dto';
import {
  calculateEndTimeWithBreaks,
  dayToReadable,
  slotToTime,
} from '../../common/schedule-time';
import { getCourseProgramStudis } from '../../common/helpers/course-program-studi.helper';

const scheduleInclude: any = {
  course: {
    include: {
      courseClasses: {
        include: {
          prodi: true,
        },
      },
      lecturers: {
        include: {
          lecturer: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },
        },
      },
    },
  },
  lecturer: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
  room: {
    select: {
      id: true,
      code: true,
      name: true,
      capacity: true,
    },
  },
  optimization: {
    select: {
      id: true,
      name: true,
      status: true,
    },
  },
};

export function buildScheduleInclude() {
  return scheduleInclude;
}

export function buildScheduleOrderBy(): Prisma.ScheduleEntryOrderByWithRelationInput[] {
  return [{ day: 'asc' }, { startSlot: 'asc' }];
}

export function buildScheduleWhere(
  versionIdOrFilters?: string | ScheduleFiltersDto,
  maybeFilters?: ScheduleFiltersDto,
): Prisma.ScheduleEntryWhereInput {
  const versionId = typeof versionIdOrFilters === 'string' ? versionIdOrFilters : undefined;
  const filters = typeof versionIdOrFilters === 'string' ? maybeFilters : versionIdOrFilters;
  const where: Prisma.ScheduleEntryWhereInput = versionId
    ? { versionId }
    : {};

  if (filters?.courseId) {
    where.courseId = filters.courseId;
  }
  if (filters?.lecturerId) {
    where.lecturerId = filters.lecturerId;
  }
  if (filters?.roomId) {
    where.roomId = filters.roomId;
  }
  if (filters?.day) {
    where.day = filters.day;
  }
  if (filters?.optimizationId) {
    where.optimizationId = filters.optimizationId;
  }
  if (filters?.isOptimized !== undefined) {
    where.isOptimized = filters.isOptimized;
  }

  return where;
}

export type ScheduleResponseEntry = any;

export function mapScheduleResponse(entry: ScheduleResponseEntry) {
  const startTime = entry.startTime || slotToTime(entry.startSlot);
  const endTime =
    entry.endTime || calculateEndTimeWithBreaks(startTime, entry.duration);

  return {
    ...entry,
    course: entry.course
      ? {
          ...entry.course,
          programStudis: getCourseProgramStudis(entry.course),
        }
      : entry.course,
    timeSlot: {
      period: entry.startSlot,
      day: dayToReadable(entry.day),
      startTime,
      endTime,
    },
  };
}
