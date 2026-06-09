import { describe, expect, test } from 'bun:test';
import {
  collectMagisterManagementSequenceViolations,
  getMagisterManagementEffectiveGapMinutes,
  isMagisterManagementRestrictedClass,
  isValidMagisterManagementScheduleWindow,
} from '../../../utils/index.js';
import type { ScheduleEntry } from '../../../types/index.js';

function createEntry(
  classId: string,
  day: string,
  startTime: string,
  endTime: string,
): ScheduleEntry {
  return {
    classId,
    className: classId,
    class: 'MM-1A',
    prodi: 'Magister Manajemen',
    lecturers: [classId],
    room: 'R101',
    timeSlot: { day, startTime, endTime, period: 1 },
    sks: 3,
    needsLab: false,
    participants: 25,
    classType: 'pagi',
    prayerTimeAdded: 0,
  };
}

describe('magister management schedule policy', () => {
  test('recognizes supported MM aliases case-insensitively', () => {
    expect(isMagisterManagementRestrictedClass('Magister Manajemen')).toBe(true);
    expect(isMagisterManagementRestrictedClass('S2 Manajemen')).toBe(true);
    expect(isMagisterManagementRestrictedClass('Magister Management')).toBe(true);
    expect(isMagisterManagementRestrictedClass('S2 Management')).toBe(true);
    expect(isMagisterManagementRestrictedClass('Program Magister Management UISI')).toBe(true);
  });

  test('does not recognize non-MM or multi-prodi classes', () => {
    expect(isMagisterManagementRestrictedClass('Informatika')).toBe(false);
    expect(isMagisterManagementRestrictedClass('Magister Riset')).toBe(false);
    expect(isMagisterManagementRestrictedClass(['Magister Manajemen', 'Informatika'])).toBe(false);
  });

  test('accepts only 15:30 and 18:30 on Thursday/Friday, plus Saturday morning worker slots', () => {
    expect(isValidMagisterManagementScheduleWindow('Thursday', '15:30')).toBe(true);
    expect(isValidMagisterManagementScheduleWindow('Friday', '18:30')).toBe(true);
    expect(isValidMagisterManagementScheduleWindow('Saturday', '07:30')).toBe(true);
    expect(isValidMagisterManagementScheduleWindow('Saturday', '18:30')).toBe(true);
  });

  test('rejects non-MM weekdays and illegal MM evening starts', () => {
    expect(isValidMagisterManagementScheduleWindow('Monday', '18:30')).toBe(false);
    expect(isValidMagisterManagementScheduleWindow('Wednesday', '15:30')).toBe(false);
    expect(isValidMagisterManagementScheduleWindow('Thursday', '13:20')).toBe(false);
    expect(isValidMagisterManagementScheduleWindow('Friday', '09:10')).toBe(false);
    expect(isValidMagisterManagementScheduleWindow('Thursday', '16:20')).toBe(false);
    expect(isValidMagisterManagementScheduleWindow('Friday', '17:10')).toBe(false);
    expect(isValidMagisterManagementScheduleWindow('Saturday', '19:20')).toBe(false);
    expect(isValidMagisterManagementScheduleWindow('Saturday', '20:10')).toBe(false);
  });

  test('treats mandatory break-only gaps as contiguous for MM sequencing', () => {
    expect(getMagisterManagementEffectiveGapMinutes('Thursday', '15:00', '15:30')).toBe(0);
    expect(getMagisterManagementEffectiveGapMinutes('Thursday', '18:00', '18:30')).toBe(0);
  });

  test('flags additional idle gaps beyond mandatory breaks for MM sequencing', () => {
    expect(getMagisterManagementEffectiveGapMinutes('Thursday', '16:20', '20:10')).toBeGreaterThan(0);
  });

  test('collects MM sequence violations per cohort and day', () => {
    const violations = collectMagisterManagementSequenceViolations([
      createEntry('MM101', 'Thursday', '15:30', '17:10'),
      createEntry('MM102', 'Thursday', '20:10', '21:00'),
    ]);

    expect(violations).toHaveLength(1);
    expect(violations[0]?.classGroup).toBe('MM-1A');
    expect(violations[0]?.effectiveGapMinutes).toBeGreaterThan(0);
  });
});
