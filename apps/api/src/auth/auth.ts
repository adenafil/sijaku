import { betterAuth } from 'better-auth';
import { prismaAdapter } from '@better-auth/prisma-adapter';
import { getPrisma } from '@sijaku/database';

type AuthInstance = Awaited<ReturnType<typeof createAuthInstance>>;

let authInstance: AuthInstance | null = null;

let initPromise: Promise<AuthInstance> | null = null;

async function createAuthInstance() {
  const prisma = await getPrisma();

  return betterAuth({
    database: prismaAdapter(prisma, {
      provider: 'mysql',
    }),
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      requireEmailVerification: false,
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
      crossSubDomainCookies: {
        enabled: true,
        domain: 'localhost',
      },
      defaultCookieAttributes: {
        sameSite: 'lax',
        secure: false,
      },
    },
    trustedOrigins: [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ],
  });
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
