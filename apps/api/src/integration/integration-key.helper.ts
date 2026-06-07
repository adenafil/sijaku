import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const API_KEY_PREFIX = 'sk_sijaku_';
const RANDOM_SEGMENT_BYTES = 32;
const PREFIX_LENGTH = 16;

export function generateIntegrationApiKey(): {
  apiKey: string;
  hash: string;
  prefix: string;
  lastFour: string;
} {
  const randomSegment = randomBytes(RANDOM_SEGMENT_BYTES).toString('base64url');
  const apiKey = `${API_KEY_PREFIX}${randomSegment}`;

  return {
    apiKey,
    hash: hashIntegrationApiKey(apiKey),
    prefix: apiKey.slice(0, PREFIX_LENGTH),
    lastFour: apiKey.slice(-4),
  };
}

export function hashIntegrationApiKey(apiKey: string): string {
  return createHash('sha256').update(apiKey).digest('hex');
}

export function compareIntegrationApiKey(
  apiKey: string,
  expectedHash: string,
): boolean {
  const hashedApiKey = Buffer.from(hashIntegrationApiKey(apiKey), 'hex');
  const storedHash = Buffer.from(expectedHash, 'hex');

  if (hashedApiKey.length !== storedHash.length) {
    return false;
  }

  return timingSafeEqual(hashedApiKey, storedHash);
}

export function buildIntegrationApiKeyPreview(
  prefix?: string | null,
  lastFour?: string | null,
): string | null {
  if (!prefix || !lastFour) {
    return null;
  }

  return `${prefix}...${lastFour}`;
}

