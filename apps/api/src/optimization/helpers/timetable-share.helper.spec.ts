import {
  decryptTimetableShareToken,
  encryptTimetableShareToken,
} from './timetable-share.helper';

describe('timetable share token encryption', () => {
  const originalKey = process.env.TIMETABLE_SHARE_ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.TIMETABLE_SHARE_ENCRYPTION_KEY = Buffer.alloc(32, 11).toString(
      'base64',
    );
  });

  afterAll(() => {
    if (originalKey === undefined)
      delete process.env.TIMETABLE_SHARE_ENCRYPTION_KEY;
    else process.env.TIMETABLE_SHARE_ENCRYPTION_KEY = originalKey;
  });

  it('round-trips a token without embedding the plaintext in the ciphertext', () => {
    const token = 'a'.repeat(43);
    const encrypted = encryptTimetableShareToken(token);

    expect(encrypted).not.toContain(token);
    expect(decryptTimetableShareToken(encrypted)).toBe(token);
  });

  it('rejects damaged ciphertext', () => {
    const encrypted = encryptTimetableShareToken('b'.repeat(43));
    const segments = encrypted.split('.');
    const ciphertext = segments[3]!;
    segments[3] = `${ciphertext.startsWith('A') ? 'B' : 'A'}${ciphertext.slice(1)}`;
    const damaged = segments.join('.');

    expect(() => decryptTimetableShareToken(damaged)).toThrow();
  });

  it('rejects ciphertext encrypted with another key', () => {
    const encrypted = encryptTimetableShareToken('c'.repeat(43));
    process.env.TIMETABLE_SHARE_ENCRYPTION_KEY = Buffer.alloc(32, 12).toString(
      'base64',
    );

    expect(() => decryptTimetableShareToken(encrypted)).toThrow();
  });

  it('requires a base64-encoded 32-byte key', () => {
    process.env.TIMETABLE_SHARE_ENCRYPTION_KEY =
      Buffer.alloc(16).toString('base64');

    expect(() => encryptTimetableShareToken('d'.repeat(43))).toThrow(
      'TIMETABLE_SHARE_ENCRYPTION_KEY must be a base64-encoded 32-byte key',
    );
  });
});
