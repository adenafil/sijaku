import { DayOfWeek } from '@sijaku/database';
import {
  calculateEndTimeWithBreaks,
  dayToEnglish,
  slotToTime,
} from '../../common/schedule-time';
import {
  TimetablePdfClassPage,
  TimetablePdfEntry,
} from '../pdf/timetable-pdf.renderer';
import {
  TimetablePdfBasis,
  TimetablePdfVariant,
} from '../types/optimization-internal.types';

type TimetableScheduleEntry = {
  id: string;
  day: DayOfWeek;
  startSlot: number;
  duration: number;
  startTime?: string | null;
  endTime?: string | null;
  course?: {
    code?: string | null;
    name?: string | null;
    kelas?: string | null;
    lecturers?: Array<{
      lecturer?: {
        id?: string | null;
        code?: string | null;
        name?: string | null;
      } | null;
    }>;
  } | null;
  lecturer?: {
    id?: string | null;
    code?: string | null;
    name?: string | null;
  } | null;
  room?: {
    code?: string | null;
  } | null;
};

export function splitClassNames(
  className: string | null | undefined,
): string[] {
  if (!className) return [];

  return className
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
}

/**
 * Shapes persisted schedule entries into renderer entries, preserving the
 * class and lecturer grouping semantics used by the existing PDF export.
 */
export function buildTimetablePdfEntries(
  scheduleEntries: TimetableScheduleEntry[],
  basis: TimetablePdfBasis,
): Map<string, TimetablePdfEntry[]> {
  const pageMap = new Map<string, TimetablePdfEntry[]>();

  for (const scheduleEntry of scheduleEntries) {
    const startTime =
      scheduleEntry.startTime || slotToTime(scheduleEntry.startSlot);
    const endTime =
      scheduleEntry.endTime ||
      calculateEndTimeWithBreaks(startTime, scheduleEntry.duration);
    const classNames = splitClassNames(scheduleEntry.course?.kelas);
    const effectiveClassNames =
      classNames.length > 0 ? classNames : ['UNASSIGNED'];
    const courseLecturers =
      scheduleEntry.course?.lecturers?.map((item) => item.lecturer) ?? [];
    const lecturerCodes =
      courseLecturers
        .map((lecturer) => lecturer?.code)
        .filter((code): code is string => Boolean(code)) ?? [];

    if (lecturerCodes.length === 0 && scheduleEntry.lecturer?.code) {
      lecturerCodes.push(scheduleEntry.lecturer.code);
    }

    const lecturerIdentitySet = new Set<string>();
    const lecturerNamesForGrouping: string[] = [];

    for (const lecturer of courseLecturers) {
      const id = lecturer?.id?.trim() ?? '';
      const code = lecturer?.code?.trim() ?? '';
      const name = lecturer?.name?.trim() ?? '';
      if (!id && !code && !name) continue;

      const identity = `${id}|${code}|${name}`;
      if (lecturerIdentitySet.has(identity)) continue;
      lecturerIdentitySet.add(identity);

      if (name) {
        lecturerNamesForGrouping.push(name);
      }
    }

    if (scheduleEntry.lecturer) {
      const id = scheduleEntry.lecturer.id?.trim() ?? '';
      const code = scheduleEntry.lecturer.code?.trim() ?? '';
      const name = scheduleEntry.lecturer.name?.trim() ?? '';
      const identity = `${id}|${code}|${name}`;

      if ((id || code || name) && !lecturerIdentitySet.has(identity)) {
        lecturerIdentitySet.add(identity);
        if (name) {
          lecturerNamesForGrouping.push(name);
        }
      }
    }

    const payloadBase = {
      classCodes: effectiveClassNames,
      courseCode: scheduleEntry.course?.code ?? '-',
      courseName: scheduleEntry.course?.name ?? 'Untitled Course',
      roomCode: scheduleEntry.room?.code ?? '-',
      lecturerCodes: lecturerCodes.length > 0 ? lecturerCodes : ['-'],
      day: dayToEnglish(scheduleEntry.day),
      startTime,
      endTime,
    };

    if (basis === 'lecturer') {
      const dedupedLecturerNames = Array.from(
        new Set(
          lecturerNamesForGrouping
            .map((name) => name.trim())
            .filter((name) => name.length > 0),
        ),
      );
      const effectiveLecturerNames =
        dedupedLecturerNames.length > 0
          ? dedupedLecturerNames
          : ['UNASSIGNED LECTURER'];

      for (const lecturerName of effectiveLecturerNames) {
        const normalizedLecturerName = lecturerName.trim();
        const bucket = pageMap.get(normalizedLecturerName) ?? [];

        bucket.push({
          className: normalizedLecturerName,
          ...payloadBase,
        });

        pageMap.set(normalizedLecturerName, bucket);
      }
      continue;
    }

    for (const className of effectiveClassNames) {
      const normalizedClassName = className.trim();
      const bucket = pageMap.get(normalizedClassName) ?? [];

      bucket.push({
        className: normalizedClassName,
        ...payloadBase,
      });

      pageMap.set(normalizedClassName, bucket);
    }
  }

  return pageMap;
}

export function groupTimetablePdfClasses(
  pageMap: Map<string, TimetablePdfEntry[]>,
  basis: TimetablePdfBasis,
): TimetablePdfClassPage[] {
  const dayOrder = new Map<string, number>([
    ['Monday', 1],
    ['Tuesday', 2],
    ['Wednesday', 3],
    ['Thursday', 4],
    ['Friday', 5],
    ['Saturday', 6],
  ]);

  return Array.from(pageMap.entries())
    .sort(([left], [right]) =>
      left.localeCompare(right, 'id-ID', {
        numeric: true,
        sensitivity: 'base',
      }),
    )
    .map(([className, entries]) => ({
      className:
        basis === 'lecturer' ? `Teacher ${className.trim()}` : className,
      entries: entries.sort((left, right) => {
        const leftDay = dayOrder.get(left.day) ?? Number.MAX_SAFE_INTEGER;
        const rightDay = dayOrder.get(right.day) ?? Number.MAX_SAFE_INTEGER;
        if (leftDay !== rightDay) return leftDay - rightDay;
        return left.startTime.localeCompare(right.startTime);
      }),
    }));
}

export function buildTimetablePdfFilename(input: {
  optimizationId: string;
  variant: TimetablePdfVariant;
  basis: TimetablePdfBasis;
  generatedAt?: Date;
}) {
  const datePart = (input.generatedAt ?? new Date())
    .toISOString()
    .split('T')[0];

  if (input.basis === 'lecturer') {
    return input.variant === 'plain'
      ? `timetable-${input.optimizationId}-${datePart}-lecturer-plain.pdf`
      : `timetable-${input.optimizationId}-${datePart}-lecturer.pdf`;
  }

  if (input.basis === 'summary') {
    return input.variant === 'plain'
      ? `timetable-${input.optimizationId}-${datePart}-summary-plain.pdf`
      : `timetable-${input.optimizationId}-${datePart}-summary.pdf`;
  }

  return input.variant === 'plain'
    ? `timetable-${input.optimizationId}-${datePart}-plain.pdf`
    : `timetable-${input.optimizationId}-${datePart}.pdf`;
}
