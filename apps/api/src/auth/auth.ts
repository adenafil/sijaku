import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { getPrisma } from '@sijaku/database';

// Lazy initialization of Better Auth with async Prisma client
let authInstance: ReturnType<typeof betterAuth> | null = null;
let initPromise: Promise<ReturnType<typeof betterAuth>> | null = null;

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
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // 1 day
    },
    socialProviders: {},
    advanced: {
      crossSubDomainCookies: {
        enabled: false,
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

export async function initAuth(): Promise<ReturnType<typeof betterAuth>> {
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

// Proxy untuk backward compatibility

export const auth: ReturnType<typeof betterAuth> = new Proxy(
  {} as ReturnType<typeof betterAuth>,
  {
    get(target, prop) {
      if (!authInstance) {
        throw new Error(
          'Auth not initialized. Call initAuth() first during application bootstrap.',
        );
      }
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-member-access
      return (authInstance as any)[prop];
    },
  },
);

export type Auth = Awaited<ReturnType<typeof initAuth>>;
