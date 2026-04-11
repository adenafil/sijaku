import { redirect } from '@tanstack/react-router'

import { serverGetSession } from '@/integrations/auth/auth-server'
import type { AuthSession } from '@/integrations/auth/auth.types'
import type { AuthRedirectReason } from '@/lib/auth-state'

interface RouteLocationLike {
  href?: string
  pathname: string
  searchStr?: string
  hash?: string
}

export interface LoginSearch {
  redirect: string | undefined
  reason: AuthRedirectReason | undefined
}

function normalizeHref(href: string): string {
  if (href.startsWith('/')) {
    return href
  }

  try {
    const url = new URL(href)
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return href
  }
}

export function getAuthRedirectTarget(location: RouteLocationLike): string {
  if (location.href) {
    return normalizeHref(location.href)
  }

  return `${location.pathname}${location.searchStr ?? ''}${location.hash ?? ''}`
}

export function buildLoginHref(
  redirectTo: string,
  reason?: AuthRedirectReason,
): string {
  const loginSearch = buildLoginSearch(redirectTo, reason)
  const params = new URLSearchParams()

  if (loginSearch.redirect) {
    params.set('redirect', loginSearch.redirect)
  }

  if (loginSearch.reason) {
    params.set('reason', loginSearch.reason)
  }

  const searchString = params.toString()
  return searchString ? `/login?${searchString}` : '/login'
}

export function buildLoginSearch(
  redirectTo?: string,
  reason?: AuthRedirectReason,
): LoginSearch {
  return {
    redirect: redirectTo || undefined,
    reason,
  }
}

export async function requireAuthBeforeLoad(
  location: RouteLocationLike,
): Promise<{ session: AuthSession }> {
  const session = await serverGetSession()

  if (!session) {
    throw redirect({
      to: '/login',
      search: buildLoginSearch(getAuthRedirectTarget(location), 'expired'),
    })
  }

  return { session }
}
