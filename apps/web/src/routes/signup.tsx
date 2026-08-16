import { createFileRoute, redirect } from '@tanstack/react-router';

import SignUpPage from '@/components/signup';
import { serverGetSession } from '@/integrations/auth/auth-server';
import { isAuthCheckFailedError } from '@/lib/auth-state';
import { logger } from '@/lib/logger';

export const Route = createFileRoute('/signup')({
  beforeLoad: async () => {
    try {
      const session = await serverGetSession();
      if (session) {
        throw redirect({ href: '/dashboard' });
      }
    } catch (error) {
      if (isAuthCheckFailedError(error)) {
        logger.error('[Auth] Signup route session precheck failed');
        return;
      }

      throw error;
    }
  },
  component: SignUpPage,
});
