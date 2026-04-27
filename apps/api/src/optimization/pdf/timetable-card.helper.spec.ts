import {
  buildCardAccentColor,
  buildCardColor,
  mergeAdjacentCards,
  splitCourseNameAcrossSegments,
  toTimetableCards,
} from './timetable-card.helper';
import type { TimetableCard } from './timetable-card.helper';

describe('timetable card helper', () => {
  const entry = {
    className: 'IF-1A',
    classCodes: ['IF-1A'],
    courseCode: 'MK001',
    courseName: 'Algoritma Struktur Data',
    roomCode: 'R101',
    lecturerCodes: ['D001'],
    day: 'Monday',
    startTime: '10:50',
    endTime: '13:20',
  };

  it('builds deterministic primary and accent colors', () => {
    expect(buildCardColor('seed-1')).toBe(buildCardColor('seed-1'));
    expect(buildCardAccentColor('seed-1')).toBe(
      buildCardAccentColor('seed-1'),
    );
    expect(buildCardAccentColor('seed-1')).not.toBe(buildCardColor('seed-1'));
  });

  it('splits entries that cross break columns into continuation segments', () => {
    const cards = toTimetableCards(entry);

    expect(cards).toHaveLength(2);
    expect(cards.map((card) => card.startCol)).toEqual([4, 6]);
    expect(cards.map((card) => card.continuationSegmentCount)).toEqual([2, 2]);
  });

  it('splits course names with stable continuation markers', () => {
    expect(splitCourseNameAcrossSegments('Algoritma Struktur Data', 2)).toEqual(
      ['Algoritma Struktur-', 'Data'],
    );
  });

  it('merges adjacent cards with the same visual identity', () => {
    const [first] = toTimetableCards({
      ...entry,
      startTime: '07:30',
      endTime: '08:20',
    });
    const [second] = toTimetableCards({
      ...entry,
      startTime: '08:20',
      endTime: '09:10',
    });

    const merged = mergeAdjacentCards([first, second] as TimetableCard[]);

    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({
      startCol: 0,
      span: 2,
      continuationSegmentCount: 1,
    });
  });
});
