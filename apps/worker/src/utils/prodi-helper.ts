import type { ScheduleEntry } from '../types/index.js';
import { normalizeClassValues } from './class-helper.js';
import { getBreakWindowsForDay } from './prayer-times.js';
import { timeToMinutes } from './time.js';

const MAGISTER_MANAGEMENT_ALLOWED_EVENING_STARTS = new Set(['15:30', '18:30']);

export function normalizeProdiValues(prodi: string | string[]): string[] {
  const values = Array.isArray(prodi) ? prodi : String(prodi).split(',');
  const seen = new Set<string>();

  return values
    .map((value) => value.trim())
    .filter(Boolean)
    .filter((value) => {
      const key = value.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function normalizeProdiForMatching(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function isMagisterManagementProdiValue(value: string): boolean {
  const normalized = normalizeProdiForMatching(value);

  if (!normalized) {
    return false;
  }

  const directAliases = [
    'magister manajemen',
    'magister management',
    's2 manajemen',
    's2 management',
  ];

  if (directAliases.some((alias) => normalized.includes(alias))) {
    return true;
  }

  const tokens = new Set(normalized.split(/\s+/).filter(Boolean));
  const hasLevelToken = tokens.has('magister') || tokens.has('s2');
  const hasProgramToken = tokens.has('manajemen') || tokens.has('management');

  return hasLevelToken && hasProgramToken;
}

export function isMagisterManagementRestrictedClass(prodi: string | string[]): boolean {
  const normalized = normalizeProdiValues(prodi);

  if (normalized.length !== 1) {
    return false;
  }

  return isMagisterManagementProdiValue(normalized[0]!);
}

export function isValidMagisterManagementScheduleWindow(day: string, startTime: string): boolean {
  if (day === 'Thursday' || day === 'Friday') {
    return MAGISTER_MANAGEMENT_ALLOWED_EVENING_STARTS.has(startTime);
  }

  if (day !== 'Saturday') {
    return false;
  }

  return MAGISTER_MANAGEMENT_ALLOWED_EVENING_STARTS.has(startTime)
    || timeToMinutes(startTime) < 15 * 60 + 30;
}

export function getMandatoryBreakMinutesBetween(day: string, startTime: string, endTime: string): number {
  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);

  if (endMinutes <= startMinutes) {
    return 0;
  }

  return getBreakWindowsForDay(day).reduce((total, window) => {
    const overlapStart = Math.max(startMinutes, window.start);
    const overlapEnd = Math.min(endMinutes, window.end);
    return total + Math.max(0, overlapEnd - overlapStart);
  }, 0);
}

export function getMagisterManagementEffectiveGapMinutes(
  day: string,
  leftEndTime: string,
  rightStartTime: string,
): number {
  const actualGap = Math.max(0, timeToMinutes(rightStartTime) - timeToMinutes(leftEndTime));
  if (actualGap === 0) {
    return 0;
  }

  const mandatoryBreakMinutes = getMandatoryBreakMinutesBetween(day, leftEndTime, rightStartTime);
  return Math.max(0, actualGap - mandatoryBreakMinutes);
}

export interface MagisterManagementSequenceViolation {
  prodiLabel: string;
  classGroup: string;
  day: string;
  previousEntry: ScheduleEntry;
  nextEntry: ScheduleEntry;
  actualGapMinutes: number;
  effectiveGapMinutes: number;
}

function buildMagisterManagementGroupDayKeys(entry: ScheduleEntry): string[] {
  if (!isMagisterManagementRestrictedClass(entry.prodi)) {
    return [];
  }

  const prodiValues = normalizeProdiValues(entry.prodi);
  const classGroups = normalizeClassValues(entry.class);

  return prodiValues.flatMap((prodi) =>
    classGroups.map((classGroup) => `${prodi.toLowerCase()}::${classGroup.toLowerCase()}::${entry.timeSlot.day}`),
  );
}

export function collectMagisterManagementSequenceViolations(
  schedule: ScheduleEntry[],
): MagisterManagementSequenceViolation[] {
  const grouped = new Map<string, { prodiLabel: string; classGroup: string; day: string; entries: ScheduleEntry[] }>();

  for (const entry of schedule) {
    if (!isMagisterManagementRestrictedClass(entry.prodi)) {
      continue;
    }

    const prodiValues = normalizeProdiValues(entry.prodi);
    const classGroups = normalizeClassValues(entry.class);
    const keys = buildMagisterManagementGroupDayKeys(entry);

    keys.forEach((key, index) => {
      const existing = grouped.get(key);
      if (existing) {
        existing.entries.push(entry);
        return;
      }

      grouped.set(key, {
        prodiLabel: prodiValues[0] ?? formatProdiLabel(entry.prodi),
        classGroup: classGroups[index % classGroups.length] ?? String(entry.class),
        day: entry.timeSlot.day,
        entries: [entry],
      });
    });
  }

  const violations: MagisterManagementSequenceViolation[] = [];

  for (const group of grouped.values()) {
    if (group.entries.length < 2) {
      continue;
    }

    group.entries.sort((left, right) => {
      const startDifference = timeToMinutes(left.timeSlot.startTime) - timeToMinutes(right.timeSlot.startTime);
      if (startDifference !== 0) {
        return startDifference;
      }

      return timeToMinutes(left.timeSlot.endTime) - timeToMinutes(right.timeSlot.endTime);
    });

    for (let index = 0; index < group.entries.length - 1; index += 1) {
      const previousEntry = group.entries[index]!;
      const nextEntry = group.entries[index + 1]!;
      const actualGapMinutes = timeToMinutes(nextEntry.timeSlot.startTime) - timeToMinutes(previousEntry.timeSlot.endTime);

      if (actualGapMinutes <= 0) {
        continue;
      }

      const effectiveGapMinutes = getMagisterManagementEffectiveGapMinutes(
        group.day,
        previousEntry.timeSlot.endTime,
        nextEntry.timeSlot.startTime,
      );

      if (effectiveGapMinutes <= 0) {
        continue;
      }

      violations.push({
        prodiLabel: group.prodiLabel,
        classGroup: group.classGroup,
        day: group.day,
        previousEntry,
        nextEntry,
        actualGapMinutes,
        effectiveGapMinutes,
      });
    }
  }

  return violations;
}

export function wouldViolateMagisterManagementSequence(
  schedule: ScheduleEntry[],
  entry: ScheduleEntry,
): boolean {
  if (!isMagisterManagementRestrictedClass(entry.prodi)) {
    return false;
  }

  const candidateSchedule = schedule.filter((existing) => existing.classId !== entry.classId);
  candidateSchedule.push(entry);

  return collectMagisterManagementSequenceViolations(candidateSchedule).some((violation) =>
    violation.previousEntry.classId === entry.classId || violation.nextEntry.classId === entry.classId,
  );
}

export function isValidGenericClassTypeWindow(startTime: string, classType: string): boolean {
  const [hour, minute] = startTime.split(':').map(Number);
  const startMinutes = hour! * 60 + minute!;

  if (classType === 'sore') {
    return startMinutes >= 15 * 60 + 30 && startMinutes < 21 * 60;
  }

  return startMinutes <= 15 * 60 + 30;
}

export function isValidSchedulePolicyTimeSlot(
  prodi: string | string[],
  classType: string,
  day: string,
  startTime: string,
): boolean {
  if (isMagisterManagementRestrictedClass(prodi)) {
    return isValidMagisterManagementScheduleWindow(day, startTime);
  }

  return isValidGenericClassTypeWindow(startTime, classType);
}

export function filterSlotsBySchedulePolicy<T extends { day: string; startTime: string }>(
  slots: T[],
  classType: string,
  prodi: string | string[],
): T[] {
  const seen = new Set<string>();

  return slots.filter((slot) => {
    if (!isValidSchedulePolicyTimeSlot(prodi, classType, slot.day, slot.startTime)) {
      return false;
    }

    const key = `${slot.day}::${slot.startTime}`;
    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

export function hasProdiOverlap(left: string | string[], right: string | string[]): boolean {
  const rightKeys = new Set(normalizeProdiValues(right).map((value) => value.toLowerCase()));
  return normalizeProdiValues(left).some((value) => rightKeys.has(value.toLowerCase()));
}

export function formatProdiLabel(prodi: string | string[]): string {
  return normalizeProdiValues(prodi).join(', ');
}

export function buildProdiDayKeys(prodi: string | string[], day: string): string[] {
  return normalizeProdiValues(prodi).map((value) => `${value}_${day}`);
}

export function isSaturdayAllowedForProdi(prodi: string | string[]): boolean {
  return isMagisterManagementRestrictedClass(prodi);
}
