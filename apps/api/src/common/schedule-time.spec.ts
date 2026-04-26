import {
  calculateEndTimeWithBreaks,
  dayToEnglish,
  dayToReadable,
  hasBreakOverlap,
  slotToEndTime,
  slotToTime,
} from './schedule-time';

describe('schedule time utilities', () => {
  it('maps known slots to configured start times', () => {
    expect(slotToTime(1)).toBe('07:30');
    expect(slotToTime(6)).toBe('11:40');
    expect(slotToTime(17)).toBe('20:10');
  });

  it('maps known slots to configured end times', () => {
    expect(slotToEndTime(1)).toBe('08:20');
    expect(slotToEndTime(10)).toBe('15:30');
    expect(slotToEndTime(17)).toBe('21:00');
  });

  it('preserves legacy fallback start time for out-of-range slots', () => {
    expect(slotToTime(18)).toBe('21:40');
  });

  it('preserves legacy fallback end time for out-of-range slots', () => {
    expect(slotToEndTime(18)).toBe('22:30');
  });

  it('skips break windows when calculating effective teaching end time', () => {
    expect(calculateEndTimeWithBreaks('10:50', 2)).toBe('13:20');
    expect(calculateEndTimeWithBreaks('14:10', 2)).toBe('16:20');
    expect(calculateEndTimeWithBreaks('17:10', 2)).toBe('19:20');
  });

  it('detects break-window overlap', () => {
    expect(hasBreakOverlap('11:00', '12:00')).toBe(true);
    expect(hasBreakOverlap('12:30', '13:20')).toBe(false);
  });

  it('maps day enum values to Indonesian readable names', () => {
    expect(dayToReadable('MONDAY')).toBe('Senin');
    expect(dayToReadable('UNKNOWN')).toBe('UNKNOWN');
  });

  it('maps day enum values to English readable names', () => {
    expect(dayToEnglish('MONDAY')).toBe('Monday');
    expect(dayToEnglish('UNKNOWN')).toBe('UNKNOWN');
  });
});
