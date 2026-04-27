import { formatDate } from './timetable-format.helper';

describe('timetable format helper', () => {
  it('formats dates with the existing en-GB behavior', () => {
    expect(formatDate(new Date('2026-04-27T00:00:00Z'))).toBe('27/04/2026');
  });
});
