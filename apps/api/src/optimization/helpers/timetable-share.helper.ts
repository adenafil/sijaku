import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from 'node:crypto';

const TOKEN_BYTES = 32;
const ENCRYPTION_IV_BYTES = 12;
const ENCRYPTION_TAG_BYTES = 16;
const ENCRYPTION_VERSION = 'v1';

export function createTimetableShareToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url');
}

export function hashTimetableShareToken(token: string): string {
  const secret = process.env.TIMETABLE_SHARE_SECRET;
  return secret
    ? createHmac('sha256', secret).update(token).digest('hex')
    : createHash('sha256').update(token).digest('hex');
}

function timetableShareEncryptionKey(): Buffer {
  const encodedKey = process.env.TIMETABLE_SHARE_ENCRYPTION_KEY?.trim();
  if (!encodedKey || !/^[A-Za-z0-9+/]+={0,2}$/.test(encodedKey)) {
    throw new Error(
      'TIMETABLE_SHARE_ENCRYPTION_KEY must be a base64-encoded 32-byte key',
    );
  }

  const key = Buffer.from(encodedKey, 'base64');
  if (key.byteLength !== 32) {
    throw new Error(
      'TIMETABLE_SHARE_ENCRYPTION_KEY must be a base64-encoded 32-byte key',
    );
  }

  return key;
}

export function encryptTimetableShareToken(token: string): string {
  const iv = randomBytes(ENCRYPTION_IV_BYTES);
  const cipher = createCipheriv(
    'aes-256-gcm',
    timetableShareEncryptionKey(),
    iv,
  );
  const ciphertext = Buffer.concat([
    cipher.update(token, 'utf8'),
    cipher.final(),
  ]);
  const authenticationTag = cipher.getAuthTag();

  return [
    ENCRYPTION_VERSION,
    iv.toString('base64url'),
    authenticationTag.toString('base64url'),
    ciphertext.toString('base64url'),
  ].join('.');
}

export function decryptTimetableShareToken(encryptedToken: string): string {
  const [version, encodedIv, encodedTag, encodedCiphertext, ...extra] =
    encryptedToken.split('.');
  if (
    version !== ENCRYPTION_VERSION ||
    !encodedIv ||
    !encodedTag ||
    !encodedCiphertext ||
    extra.length > 0
  ) {
    throw new Error('Invalid encrypted timetable share token');
  }

  const iv = Buffer.from(encodedIv, 'base64url');
  const authenticationTag = Buffer.from(encodedTag, 'base64url');
  const ciphertext = Buffer.from(encodedCiphertext, 'base64url');
  if (
    iv.byteLength !== ENCRYPTION_IV_BYTES ||
    authenticationTag.byteLength !== ENCRYPTION_TAG_BYTES ||
    ciphertext.byteLength === 0
  ) {
    throw new Error('Invalid encrypted timetable share token');
  }

  const decipher = createDecipheriv(
    'aes-256-gcm',
    timetableShareEncryptionKey(),
    iv,
  );
  decipher.setAuthTag(authenticationTag);

  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString('utf8');
}

export function publicTimetableFilename(
  basis: 'class' | 'lecturer' | 'summary',
  generatedAt = new Date(),
): string {
  const date = generatedAt.toISOString().slice(0, 10);
  const label =
    basis === 'lecturer'
      ? 'lecturers'
      : basis === 'summary'
        ? 'summary'
        : 'classes';
  return `timetable-${label}-${date}.pdf`;
}
