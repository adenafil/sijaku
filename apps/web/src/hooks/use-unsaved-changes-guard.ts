import { useBlocker } from '@tanstack/react-router'

export const DEFAULT_UNSAVED_CHANGES_MESSAGE =
  'Are you sure you want to leave? Unsaved schedule changes will be lost.'

interface ShouldBlockUnsavedChangesNavigationInput {
  enabled: boolean
  currentPathname?: string
  nextPathname?: string
  ignoreSearchOnly?: boolean
  confirmLeave: () => boolean
}

export function shouldBlockUnsavedChangesNavigation({
  enabled,
  currentPathname,
  nextPathname,
  ignoreSearchOnly = true,
  confirmLeave,
}: ShouldBlockUnsavedChangesNavigationInput): boolean {
  if (!enabled) return false

  if (
    ignoreSearchOnly &&
    currentPathname &&
    nextPathname &&
    currentPathname === nextPathname
  ) {
    return false
  }

  return !confirmLeave()
}

interface UseUnsavedChangesGuardOptions {
  enabled: boolean
  message?: string
  ignoreSearchOnly?: boolean
}

export function useUnsavedChangesGuard({
  enabled,
  message = DEFAULT_UNSAVED_CHANGES_MESSAGE,
  ignoreSearchOnly = true,
}: UseUnsavedChangesGuardOptions) {
  useBlocker({
    shouldBlockFn: ({ current, next }) =>
      shouldBlockUnsavedChangesNavigation({
        enabled,
        currentPathname: current.pathname,
        nextPathname: next.pathname,
        ignoreSearchOnly,
        confirmLeave: () => window.confirm(message),
      }),
    enableBeforeUnload: () => enabled,
  })
}
