import { normalizeProdiName, parseLabFlag, parsePreferredTime } from './excel.helper';

describe('excel.helper', () => {
  describe('normalizeProdiName', () => {
    it('normalizes management aliases to Indonesian canonical names', () => {
      expect(normalizeProdiName('management')).toBe('Manajemen');
      expect(normalizeProdiName('MANAJEMEN')).toBe('Manajemen');
      expect(normalizeProdiName('magister management')).toBe(
        'Magister Manajemen',
      );
      expect(normalizeProdiName('Magister Manajemen')).toBe(
        'Magister Manajemen',
      );
    });

    it('normalizes official dosen sample aliases', () => {
      expect(normalizeProdiName('Akuntanasi')).toBe('Akuntansi');
      expect(normalizeProdiName('DKV')).toBe('Desain Komunikasi Visual');
      expect(normalizeProdiName('LB')).toBe('Luar Biasa');
    });
  });

  describe('parseLabFlag', () => {
    it('accepts official and fallback boolean values', () => {
      expect(parseLabFlag('yes')).toBe(true);
      expect(parseLabFlag('no')).toBe(false);
      expect(parseLabFlag('true')).toBe(true);
      expect(parseLabFlag('false')).toBe(false);
      expect(parseLabFlag('1')).toBe(true);
      expect(parseLabFlag('0')).toBe(false);
      expect(parseLabFlag('ya')).toBe(true);
      expect(parseLabFlag('tidak')).toBe(false);
    });

    it('throws on unsupported values', () => {
      expect(() => parseLabFlag('maybe')).toThrow(
        'should_on_the_lab must use yes/no, true/false, 1/0, or ya/tidak',
      );
    });
  });

  describe('parsePreferredTime', () => {
    it('maps lecturer preferred time ranges to the supported 07.30-21.00 slots', () => {
      expect(
        parsePreferredTime(
          '18.30 - 21.00 Thursday, 09.30 - 17.00 Monday, 07.30 - 16.20 Saturday',
        ),
      ).toEqual([
        { day: 'THURSDAY', startSlot: 15, endSlot: 17 },
        { day: 'MONDAY', startSlot: 3, endSlot: 12 },
        { day: 'SATURDAY', startSlot: 1, endSlot: 11 },
      ]);
    });

    it('accepts a single supported slot range', () => {
      expect(parsePreferredTime('18.30 - 19.20 Thursday')).toEqual([
        { day: 'THURSDAY', startSlot: 15, endSlot: 15 },
      ]);
    });

    it('accepts multiple preferred times with uppercase english days', () => {
      expect(
        parsePreferredTime('18.30 - 21.00 Thursday, 09.10 - 16.20 FRIDAY'),
      ).toEqual([
        { day: 'THURSDAY', startSlot: 15, endSlot: 17 },
        { day: 'FRIDAY', startSlot: 3, endSlot: 11 },
      ]);
    });

    it('accepts uppercase english day input case-insensitively', () => {
      expect(parsePreferredTime('09.10 - 16.20 FRIDAY')).toEqual([
        { day: 'FRIDAY', startSlot: 3, endSlot: 11 },
      ]);
    });

    it('accepts legacy Indonesian day aliases', () => {
      expect(parsePreferredTime('09.10 - 16.20 Jumat')).toEqual([
        { day: 'FRIDAY', startSlot: 3, endSlot: 11 },
      ]);
    });
  });
});
