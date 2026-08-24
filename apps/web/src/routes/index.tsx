import { createFileRoute, redirect } from '@tanstack/react-router';
import { serverGetSession } from '@/integrations/auth/auth-server';
import { isAuthCheckFailedError } from '@/lib/auth-state';
import { logger } from '@/lib/logger';
import { getInitialSetupStatus } from '@/integrations/api/initial-setup';

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    const setup = await getInitialSetupStatus();
    if (setup.phase !== 'COMPLETED') {
      throw redirect({ href: '/setup' });
    }

    let session = null;

    try {
      session = await serverGetSession();
    } catch (error) {
      if (isAuthCheckFailedError(error)) {
        logger.error('[Auth] Root route session precheck failed');
      } else {
        throw error;
      }
    }
    
    if (session) {
      throw redirect({
        to: '/dashboard',
      });
    } else {
      throw redirect({
        href: '/login',
      });
    }
  },
});
