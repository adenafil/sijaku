import { redirect } from '@tanstack/react-router';

import { serverGetSession } from '@/integrations/auth/auth-server';
import type { AuthSession } from '@/integrations/auth/auth.types';
import {
  isAuthCheckFailedError,
  type AuthRedirectReason,
} from '@/lib/auth-state';
import { logger } from '@/lib/logger';
import { getInitialSetupStatus } from '@/integrations/api/initial-setup';

interface RouteLocationLike {
  href?: string;
  pathname: string;
  searchStr?: string;
  hash?: string;
}

export interface LoginSearch {
  redirect: string | undefined;
  reason: AuthRedirectReason | undefined;
}

function normalizeHref(href: string): string {
  if (href.startsWith('/')) {
    return href;
  }

  try {
    const url = new URL(href);
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return href;
  }
}

export function getAuthRedirectTarget(location: RouteLocationLike): string {
  if (location.href) {
    return normalizeHref(location.href);
  }

  return `${location.pathname}${location.searchStr ?? ''}${location.hash ?? ''}`;
}

export function buildLoginHref(
  redirectTo: string,
  reason?: AuthRedirectReason,
): string {
  const loginSearch = buildLoginSearch(redirectTo, reason);
  const params = new URLSearchParams();

  if (loginSearch.redirect) {
    params.set('redirect', loginSearch.redirect);
  }

  if (loginSearch.reason) {
    params.set('reason', loginSearch.reason);
  }

  const searchString = params.toString();
  return searchString ? `/login?${searchString}` : '/login';
}

export function buildLoginSearch(
  redirectTo?: string,
  reason?: AuthRedirectReason,
): LoginSearch {
  return {
    redirect: redirectTo || undefined,
    reason,
  };
}

export async function requireAuthBeforeLoad(
  location: RouteLocationLike,
): Promise<{ session: AuthSession | null }> {
  let session: AuthSession | null;

  try {
    session = await serverGetSession();
  } catch (error) {
    if (isAuthCheckFailedError(error)) {
      logger.error('[Auth] Route auth check failed', {
        target: getAuthRedirectTarget(location),
      });
      return { session: null };
    }

    throw error;
  }

  if (!session) {
    logger.debug('[Auth] Route redirect to login', {
      target: getAuthRedirectTarget(location),
      reason: 'expired',
    });

    throw redirect({
      to: '/login',
      search: buildLoginSearch(getAuthRedirectTarget(location), 'expired'),
    });
  }

  const setup = await getInitialSetupStatus();
  if (setup.phase !== 'COMPLETED' && location.pathname !== '/setup') {
    throw redirect({ href: '/setup' });
  }

  return { session };
}

export async function requireAdminBeforeLoad(location: RouteLocationLike) {
  const result = await requireAuthBeforeLoad(location);
  if (result.session?.user.role !== 'admin') {
    throw redirect({ to: '/dashboard' });
  }
  return result;
}
