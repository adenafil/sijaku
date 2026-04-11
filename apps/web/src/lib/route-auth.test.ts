import { describe, expect, it } from 'vitest'

import { buildLoginHref, getAuthRedirectTarget } from './route-auth'

describe('route-auth helpers', () => {
  it('builds the login href with redirect and expiry reason', () => {
    expect(buildLoginHref('/courses?page=2', 'expired')).toBe(
      '/login?redirect=%2Fcourses%3Fpage%3D2&reason=expired',
    )
  })

  it('prefers href when constructing the post-login redirect target', () => {
    expect(
      getAuthRedirectTarget({
        href: '/optimization/detail/123?tab=metrics',
        pathname: '/optimization/detail/123',
      }),
    ).toBe('/optimization/detail/123?tab=metrics')
  })

  it('falls back to pathname, search, and hash when href is unavailable', () => {
    expect(
      getAuthRedirectTarget({
        pathname: '/settings',
        searchStr: '?section=profile',
        hash: '#password',
      }),
    ).toBe('/settings?section=profile#password')
  })
})
