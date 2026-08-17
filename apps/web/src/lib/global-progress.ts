export const INITIAL_ONLY_GLOBAL_PROGRESS_META = {
  globalProgress: 'initial-only',
} as const;

interface TrackableQuery {
  meta?: Record<string, unknown>;
  state: {
    data: unknown;
  };
}

interface TrackableMutation {
  options: {
    meta?: Record<string, unknown>;
  };
}

export function shouldTrackGlobalQuery(query: TrackableQuery): boolean {
  const mode = query.meta?.globalProgress;

  if (mode === false) return false;
  if (mode === 'initial-only') return query.state.data === undefined;

  return true;
}

export function shouldTrackGlobalMutation(
  mutation: TrackableMutation,
): boolean {
  return mutation.options.meta?.globalProgress !== false;
}
