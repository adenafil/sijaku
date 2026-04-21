import { normalizeProdiName, parseLabFlag } from './excel.helper';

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
});
