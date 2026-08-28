import { betterAuth } from 'better-auth';
import { prismaAdapter } from '@better-auth/prisma-adapter';
import { admin, createAccessControl } from 'better-auth/plugins';
import { getPrisma } from '@sijaku/database';
import { authRedisStorage } from './auth-redis.storage';
import {
  getApiPublicUrl,
  getCookieDomain,
  getCookieSecure,
  getTrustedOrigins,
} from '../config/runtime-env';

interface AuthInstance {
  handler(request: Request): Promise<Response>;
  api: {
    getSession(input: { headers: Headers }): Promise<any>;
    createUser(input: {
      headers: Headers;
      body: { name: string; email: string; password: string };
    }): Promise<{ user: { id: string } }>;
    setUserPassword(input: {
      headers: Headers;
      body: { userId: string; newPassword: string };
    }): Promise<{ status: boolean }>;
    revokeUserSessions(input: {
      headers: Headers;
      body: { userId: string };
    }): Promise<{ success: boolean }>;
    signUpEmail(input: {
      body: { name: string; email: string; password: string };
      returnHeaders?: false;
    }): Promise<{ user: { id: string } }>;
    signUpEmail(input: {
      body: { name: string; email: string; password: string };
      returnHeaders: true;
    }): Promise<{
      headers: Headers;
      response: { user: { id: string; name: string; email: string } };
    }>;
    signInEmail(input: {
      body: { email: string; password: string };
      returnHeaders: true;
    }): Promise<{
      headers: Headers;
      response: { user: { id: string; name: string; email: string } };
    }>;
  };
}

let authInstance: AuthInstance | null = null;

let initPromise: Promise<AuthInstance> | null = null;

async function createAuthInstance(): Promise<AuthInstance> {
  const prisma = await getPrisma();
  const cookieDomain = getCookieDomain();

  const adminStatements = {
    user: [
      'create',
      'list',
      'set-role',
      'ban',
      'impersonate',
      'impersonate-admins',
      'delete',
      'set-password',
      'set-email',
      'get',
      'update',
    ],
    session: ['list', 'revoke', 'delete'],
  } as const;
  const accessControl = createAccessControl(adminStatements);
  const adminRole = accessControl.newRole({
    user: ['create', 'list', 'set-password', 'get', 'update'],
    session: ['list', 'revoke', 'delete'],
  });
  const operatorRole = accessControl.newRole({ user: [], session: [] });

  return betterAuth({
    database: prismaAdapter(prisma, {
      provider: 'mysql',
    }),
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: getApiPublicUrl(),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      requireEmailVerification: false,
    },
    plugins: [
      admin({
        ac: accessControl,
        roles: {
          admin: adminRole,
          user: operatorRole,
        },
        defaultRole: 'user',
        adminRoles: ['admin'],
      }),
    ],
    secondaryStorage: authRedisStorage,
    rateLimit: {
      enabled: true,
      storage: 'secondary-storage',
      customRules: {
        '/sign-in/email': { window: 60, max: 10 },
        '/sign-up/email': { window: 60, max: 3 },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
    socialProviders: {},
    advanced: {
      database: {
        generateId: 'uuid',
      },
      crossSubDomainCookies: cookieDomain
        ? {
            enabled: true,
            domain: cookieDomain,
          }
        : undefined,
      defaultCookieAttributes: {
        sameSite: 'lax',
        secure: getCookieSecure(),
      },
    },
    trustedOrigins: getTrustedOrigins(),
  }) as unknown as AuthInstance;
}

/**
 * Lazily initializes the Better Auth instance once Prisma is ready during app
 * bootstrap, then reuses the same instance for later callers.
 */
export async function initAuth(): Promise<AuthInstance> {
  if (authInstance) {
    return authInstance;
  }

  if (!initPromise) {
    initPromise = createAuthInstance().then((instance) => {
      authInstance = instance;
      return instance;
    });
  }

  return initPromise;
}

/**
 * Backward-compatible auth proxy for modules that import `auth` directly after
 * bootstrap initialization has completed.
 */
export const auth: AuthInstance = new Proxy({} as AuthInstance, {
  get(_target, prop) {
    if (!authInstance) {
      throw new Error(
        'Auth not initialized. Call initAuth() first during application bootstrap.',
      );
    }
    return Reflect.get(authInstance, prop);
  },
});

export type AuthType = AuthInstance;
