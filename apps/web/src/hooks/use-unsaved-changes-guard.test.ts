import { describe, expect, it, vi } from 'vitest'
import { shouldBlockUnsavedChangesNavigation } from '@/hooks/use-unsaved-changes-guard'

describe('shouldBlockUnsavedChangesNavigation', () => {
  it('does not block when disabled', () => {
    expect(
      shouldBlockUnsavedChangesNavigation({
        enabled: false,
        currentPathname: '/optimization/1/view-simple',
        nextPathname: '/dashboard',
        confirmLeave: () => false,
      }),
    ).toBe(false)
  })

  it('does not call confirmLeave when disabled', () => {
    const confirmLeave = vi.fn(() => false)

    shouldBlockUnsavedChangesNavigation({
      enabled: false,
      currentPathname: '/optimization/1/view-simple',
      nextPathname: '/dashboard',
      confirmLeave,
    })

    expect(confirmLeave).not.toHaveBeenCalled()
  })

  it('does not block search-only navigation when ignoreSearchOnly is true and pathname is the same', () => {
    const confirmLeave = vi.fn(() => false)

    expect(
      shouldBlockUnsavedChangesNavigation({
        enabled: true,
        currentPathname: '/optimization/1/view-simple',
        nextPathname: '/optimization/1/view-simple',
        ignoreSearchOnly: true,
        confirmLeave,
      }),
    ).toBe(false)
    expect(confirmLeave).not.toHaveBeenCalled()
  })

  it('blocks when enabled, pathname differs, and the user cancels', () => {
    expect(
      shouldBlockUnsavedChangesNavigation({
        enabled: true,
        currentPathname: '/optimization/1/view-simple',
        nextPathname: '/dashboard',
        confirmLeave: () => false,
      }),
    ).toBe(true)
  })

  it('allows navigation when enabled, pathname differs, and the user confirms', () => {
    expect(
      shouldBlockUnsavedChangesNavigation({
        enabled: true,
        currentPathname: '/optimization/1/view-simple',
        nextPathname: '/dashboard',
        confirmLeave: () => true,
      }),
    ).toBe(false)
  })

  it('blocks search-only navigation when ignoreSearchOnly is false and the user cancels', () => {
    expect(
      shouldBlockUnsavedChangesNavigation({
        enabled: true,
        currentPathname: '/optimization/1/view-simple',
        nextPathname: '/optimization/1/view-simple',
        ignoreSearchOnly: false,
        confirmLeave: () => false,
      }),
    ).toBe(true)
  })
})
