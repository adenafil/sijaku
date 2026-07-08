import type {
  OptimizationPlacementIssueDraft,
  ScheduleEntry,
} from '../types/index.js';

export type OptimizationViolationLike = {
  constraintType: string;
  constraintName: string;
  description?: string | null;
  score?: number;
  penalty?: number;
};

function asList(value: string | string[] | null | undefined) {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return values
    .flatMap((item) => item.split(',').map((part) => part.trim()))
    .filter(Boolean);
}

function includesToken(description: string, token: string | null | undefined) {
  if (!token) return false;
  return description.toLowerCase().includes(token.toLowerCase());
}

function getClassLabel(entry: ScheduleEntry) {
  return asList(entry.class).join(', ');
}

function getProdiLabel(entry: ScheduleEntry) {
  return asList(entry.prodi).join(', ');
}

function findAffectedEntries(
  violation: OptimizationViolationLike,
  schedule: ScheduleEntry[],
) {
  const description = violation.description ?? '';
  if (!description) return [];
  const hasClassMention = schedule.some((entry) =>
    asList(entry.class).some((className) => includesToken(description, className)),
  );

  return schedule.filter((entry) => {
    const classNames = asList(entry.class);
    if (hasClassMention) {
      return classNames.some((className) => includesToken(description, className));
    }
    return includesToken(description, entry.classId);
  });
}

function issueKey(entry: ScheduleEntry) {
  return `${entry.classId}::${getClassLabel(entry)}::${entry.room}::${entry.timeSlot?.day ?? ''}::${entry.timeSlot?.startTime ?? ''}`;
}

function violationReason(violation: OptimizationViolationLike) {
  const description = violation.description?.trim();
  return description
    ? `${violation.constraintName}: ${description}`
    : violation.constraintName;
}

export function buildHardViolationPlacementIssues(
  schedule: ScheduleEntry[],
  violations: OptimizationViolationLike[],
): OptimizationPlacementIssueDraft[] {
  const grouped = new Map<
    string,
    {
      entry: ScheduleEntry;
      violations: string[];
      constraints: Set<string>;
    }
  >();

  for (const violation of violations) {
    if (violation.constraintType !== 'hard') continue;

    const affectedEntries = findAffectedEntries(violation, schedule);
    for (const entry of affectedEntries) {
      const key = issueKey(entry);
      const existing =
        grouped.get(key) ??
        {
          entry,
          violations: [],
          constraints: new Set<string>(),
        };
      const reason = violationReason(violation);
      if (!existing.violations.includes(reason)) {
        existing.violations.push(reason);
      }
      existing.constraints.add(violation.constraintName);
      grouped.set(key, existing);
    }
  }

  return Array.from(grouped.values()).map(({ entry, violations, constraints }) => ({
    type: 'HARD_VIOLATION',
    severity: 'BLOCKER',
    courseCode: entry.classId,
    courseName: entry.className,
    className: getClassLabel(entry) || null,
    prodi: getProdiLabel(entry) || null,
    classType: entry.classType ?? null,
    lecturerCodes: entry.lecturers ?? [],
    roomCode: entry.room ?? null,
    day: entry.timeSlot?.day ?? null,
    startTime: entry.timeSlot?.startTime ?? null,
    endTime: entry.timeSlot?.endTime ?? null,
    reason:
      violations.length === 1
        ? violations[0]!
        : `${violations.length} hard violations terdeteksi pada kelas ini.`,
    details: {
      source: 'final_hard_violations',
      constraints: Array.from(constraints),
      violations,
    },
  }));
}
