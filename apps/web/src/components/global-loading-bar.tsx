import { useEffect, useRef, useState } from 'react';
import { useIsFetching, useIsMutating } from '@tanstack/react-query';
import { useRouterState } from '@tanstack/react-router';
import {
  shouldTrackGlobalMutation,
  shouldTrackGlobalQuery,
} from '@/lib/global-progress';

const SHOW_DELAY_MS = 120;
const COMPLETE_DURATION_MS = 180;

type ProgressPhase = 'hidden' | 'loading' | 'complete';

export function TopLoadingBar({ active }: { active: boolean }) {
  const [phase, setPhase] = useState<ProgressPhase>('hidden');
  const phaseRef = useRef<ProgressPhase>('hidden');
  const showTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updatePhase = (nextPhase: ProgressPhase) => {
    phaseRef.current = nextPhase;
    setPhase(nextPhase);
  };

  useEffect(() => {
    if (showTimerRef.current) {
      clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }

    if (active) {
      if (phaseRef.current === 'complete') {
        updatePhase('loading');
      } else if (phaseRef.current === 'hidden') {
        showTimerRef.current = setTimeout(() => {
          showTimerRef.current = null;
          updatePhase('loading');
        }, SHOW_DELAY_MS);
      }
    } else if (phaseRef.current === 'loading') {
      updatePhase('complete');
      hideTimerRef.current = setTimeout(() => {
        hideTimerRef.current = null;
        updatePhase('hidden');
      }, COMPLETE_DURATION_MS);
    }

    return () => {
      if (showTimerRef.current) clearTimeout(showTimerRef.current);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [active]);

  const isVisible = phase !== 'hidden';

  return (
    <div
      className="global-loading-bar"
      data-phase={phase}
      role={isVisible ? 'progressbar' : undefined}
      aria-label={isVisible ? 'Memuat' : undefined}
      aria-valuemin={isVisible ? 0 : undefined}
      aria-valuemax={isVisible ? 100 : undefined}
      aria-valuetext={isVisible ? 'Sedang memuat' : undefined}
    >
      <div className="global-loading-bar__indicator" />
    </div>
  );
}

export function GlobalLoadingBar() {
  const isRouteLoading = useRouterState({
    select: (state) => state.isLoading,
  });
  const fetchingCount = useIsFetching({
    predicate: shouldTrackGlobalQuery,
  });
  const mutatingCount = useIsMutating({
    predicate: shouldTrackGlobalMutation,
  });

  return (
    <TopLoadingBar
      active={isRouteLoading || fetchingCount > 0 || mutatingCount > 0}
    />
  );
}
