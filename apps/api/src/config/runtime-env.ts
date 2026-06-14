const LOCAL_DEV_API_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

const LOCAL_DEV_WEB_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

function normalizeUrl(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

function parseCsv(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map(normalizeUrl);
}

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (!value) {
    return fallback;
  }

  const normalized = value.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) {
    return true;
  }

  if (['0', 'false', 'no', 'off'].includes(normalized)) {
    return false;
  }

  return fallback;
}

export function getApiPublicUrl(): string {
  const configuredUrl = process.env.API_PUBLIC_URL || process.env.BETTER_AUTH_URL;
  if (configuredUrl) {
    return normalizeUrl(configuredUrl);
  }

  return LOCAL_DEV_API_ORIGINS[0];
}

export function getWebPublicUrl(): string {
  if (process.env.WEB_PUBLIC_URL) {
    return normalizeUrl(process.env.WEB_PUBLIC_URL);
  }

  return LOCAL_DEV_WEB_ORIGINS[0];
}

export function getCorsOrigins(): string[] {
  const configuredOrigins = parseCsv(process.env.CORS_ORIGINS);
  if (configuredOrigins.length > 0) {
    return configuredOrigins;
  }

  if (process.env.NODE_ENV === 'production') {
    return [getWebPublicUrl()];
  }

  return LOCAL_DEV_WEB_ORIGINS;
}

export function getTrustedOrigins(): string[] {
  const configuredOrigins = parseCsv(process.env.TRUSTED_ORIGINS);
  if (configuredOrigins.length > 0) {
    return configuredOrigins;
  }

  if (process.env.NODE_ENV === 'production') {
    return Array.from(new Set([getApiPublicUrl(), getWebPublicUrl()]));
  }

  return [...LOCAL_DEV_API_ORIGINS, ...LOCAL_DEV_WEB_ORIGINS];
}

export function getCookieDomain(): string | undefined {
  const configuredDomain = process.env.COOKIE_DOMAIN?.trim();
  if (configuredDomain) {
    return configuredDomain;
  }

  if (process.env.NODE_ENV === 'production') {
    return undefined;
  }

  return 'localhost';
}

export function getCookieSecure(): boolean {
  return parseBoolean(
    process.env.COOKIE_SECURE,
    process.env.NODE_ENV === 'production',
  );
}
