import {
  normalizeDay,
  splitContiguousIndexes,
} from './timetable-layout.helper';

describe('timetable layout helper', () => {
  it('normalizes uppercase enum values, English labels, and Indonesian labels', () => {
    expect(normalizeDay('MONDAY')).toBe('Monday');
    expect(normalizeDay('Wednesday')).toBe('Wednesday');
    expect(normalizeDay('Jumat')).toBe('Friday');
    expect(normalizeDay('Minggu')).toBeNull();
  });

  it('splits contiguous indexes into stable ranges', () => {
    expect(splitContiguousIndexes([1, 2, 4, 5])).toEqual([
      { start: 1, end: 2 },
      { start: 4, end: 5 },
    ]);
  });
});
