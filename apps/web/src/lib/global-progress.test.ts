import { describe, expect, it } from 'vitest';
import {
  shouldTrackGlobalMutation,
  shouldTrackGlobalQuery,
} from './global-progress';

describe('global progress filters', () => {
  it('tracks regular queries and mutations by default', () => {
    expect(
      shouldTrackGlobalQuery({ meta: undefined, state: { data: undefined } }),
    ).toBe(true);
    expect(shouldTrackGlobalMutation({ options: {} })).toBe(true);
  });

  it('tracks initial-only queries only before data is available', () => {
    expect(
      shouldTrackGlobalQuery({
        meta: { globalProgress: 'initial-only' },
        state: { data: undefined },
      }),
    ).toBe(true);
    expect(
      shouldTrackGlobalQuery({
        meta: { globalProgress: 'initial-only' },
        state: { data: { progress: 0.5 } },
      }),
    ).toBe(false);
  });

  it('allows queries and mutations to opt out', () => {
    expect(
      shouldTrackGlobalQuery({
        meta: { globalProgress: false },
        state: { data: undefined },
      }),
    ).toBe(false);
    expect(
      shouldTrackGlobalMutation({
        options: { meta: { globalProgress: false } },
      }),
    ).toBe(false);
  });
});
