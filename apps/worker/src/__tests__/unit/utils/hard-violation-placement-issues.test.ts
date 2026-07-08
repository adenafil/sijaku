import { describe, expect, test } from 'bun:test';
import { buildHardViolationPlacementIssues } from '../../../utils/hard-violation-placement-issues.js';
import type { ScheduleEntry } from '../../../types/index.js';

function createEntry(overrides: Partial<ScheduleEntry> = {}): ScheduleEntry {
  return {
    classId: 'IF101',
    className: 'Algoritma',
    class: 'IF-1A',
    prodi: 'Informatika',
    lecturers: ['DSN01'],
    room: 'R101',
    timeSlot: {
      day: 'Monday',
      startTime: '07:30',
      endTime: '10:00',
      period: 1,
    },
    sks: 3,
    needsLab: false,
    participants: 30,
    classType: 'pagi',
    prayerTimeAdded: 0,
    ...overrides,
  };
}

describe('buildHardViolationPlacementIssues', () => {
  test('creates a blocker hard violation issue for a matched final schedule entry', () => {
    const issues = buildHardViolationPlacementIssues(
      [createEntry()],
      [
        {
          constraintType: 'hard',
          constraintName: 'No Lecturer Conflict',
          description: 'IF101 IF-1A conflicts with another class',
          score: 1,
        },
      ],
    );

    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      type: 'HARD_VIOLATION',
      severity: 'BLOCKER',
      courseCode: 'IF101',
      className: 'IF-1A',
      roomCode: 'R101',
      reason: 'No Lecturer Conflict: IF101 IF-1A conflicts with another class',
    });
  });

  test('groups multiple hard violations for the same class into one issue', () => {
    const issues = buildHardViolationPlacementIssues(
      [createEntry()],
      [
        {
          constraintType: 'hard',
          constraintName: 'No Room Conflict',
          description: 'IF101 IF-1A overlaps in R101',
        },
        {
          constraintType: 'hard',
          constraintName: 'Room Capacity',
          description: 'IF101 IF-1A exceeds room capacity',
        },
      ],
    );

    expect(issues).toHaveLength(1);
    expect(issues[0]?.reason).toBe('2 hard violations terdeteksi pada kelas ini.');
    expect(issues[0]?.details?.violations).toHaveLength(2);
  });

  test('creates one issue for each class affected by a paired conflict', () => {
    const issues = buildHardViolationPlacementIssues(
      [
        createEntry(),
        createEntry({
          classId: 'IF102',
          className: 'Struktur Data',
          class: 'IF-1B',
          room: 'R102',
        }),
      ],
      [
        {
          constraintType: 'hard',
          constraintName: 'No Lecturer Conflict',
          description: 'IF101 IF-1A conflicts with IF102 IF-1B',
        },
      ],
    );

    expect(issues).toHaveLength(2);
    expect(issues.map((issue) => issue.courseCode).sort()).toEqual(['IF101', 'IF102']);
  });
});
