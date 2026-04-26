export function getTipDismissStorageKey(prefix: string, sessionId: string): string {
  return `${prefix}:${sessionId}`
}

export function getTipDialogState(
  prefix: string,
  sessionId: string | null | undefined,
  storage: Pick<Storage, 'getItem'>,
): { isTipDismissed: boolean; isTipDialogOpen: boolean } {
  if (!sessionId) {
    return { isTipDismissed: false, isTipDialogOpen: false }
  }

  const dismissed = storage.getItem(getTipDismissStorageKey(prefix, sessionId)) === '1'
  return { isTipDismissed: dismissed, isTipDialogOpen: !dismissed }
}

/**
 * Persists the per-session schedule tip dismissal flag used by both schedule
 * views without coupling either view to localStorage key construction.
 */
export function persistTipDismissForSession(
  prefix: string,
  sessionId: string | null | undefined,
  storage: Pick<Storage, 'setItem'>,
): boolean {
  if (!sessionId) return false
  storage.setItem(getTipDismissStorageKey(prefix, sessionId), '1')
  return true
}
