import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const DEFAULT_SWAGGER_DOCS_USERNAME = 'admin';
const BASIC_AUTH_PREFIX = 'Basic ';
const SWAGGER_DOCS_REALM = 'SIJAKU API Docs';

export interface SwaggerDocsAuthConfig {
  username: string;
  password: string;
}

type Env = NodeJS.ProcessEnv;

export function getSwaggerDocsAuthConfig(
  env: Env = process.env,
): SwaggerDocsAuthConfig | null {
  const password = env.SWAGGER_DOCS_PASSWORD?.trim();

  if (!password) {
    if (env.NODE_ENV === 'production') {
      throw new Error(
        'SWAGGER_DOCS_PASSWORD must be set in production to protect /api/docs',
      );
    }

    return null;
  }

  return {
    username:
      env.SWAGGER_DOCS_USERNAME?.trim() || DEFAULT_SWAGGER_DOCS_USERNAME,
    password,
  };
}

export function isSwaggerDocsBasicAuthValid(
  authorizationHeader: string | undefined,
  config: SwaggerDocsAuthConfig,
): boolean {
  const credentials = parseBasicAuthHeader(authorizationHeader);

  if (!credentials) {
    return false;
  }

  return (
    timingSafeStringEqual(credentials.username, config.username) &&
    timingSafeStringEqual(credentials.password, config.password)
  );
}

export function createSwaggerDocsAuthMiddleware(
  config: SwaggerDocsAuthConfig | null,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!config || isSwaggerDocsBasicAuthValid(req.headers.authorization, config)) {
      next();
      return;
    }

    res.setHeader(
      'WWW-Authenticate',
      `Basic realm="${SWAGGER_DOCS_REALM}", charset="UTF-8"`,
    );
    res.status(401).send('Authentication required');
  };
}

function parseBasicAuthHeader(
  authorizationHeader: string | undefined,
): { username: string; password: string } | null {
  if (!authorizationHeader?.startsWith(BASIC_AUTH_PREFIX)) {
    return null;
  }

  const encodedCredentials = authorizationHeader.slice(BASIC_AUTH_PREFIX.length);
  let decodedCredentials: string;

  try {
    decodedCredentials = Buffer.from(encodedCredentials, 'base64').toString(
      'utf8',
    );
  } catch {
    return null;
  }

  const separatorIndex = decodedCredentials.indexOf(':');
  if (separatorIndex < 0) {
    return null;
  }

  return {
    username: decodedCredentials.slice(0, separatorIndex),
    password: decodedCredentials.slice(separatorIndex + 1),
  };
}

function timingSafeStringEqual(actual: string, expected: string): boolean {
  const actualHash = createHash('sha256').update(actual).digest();
  const expectedHash = createHash('sha256').update(expected).digest();

  return timingSafeEqual(actualHash, expectedHash);
}
