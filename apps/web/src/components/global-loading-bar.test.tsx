// @vitest-environment jsdom

import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TopLoadingBar } from './global-loading-bar';

describe('TopLoadingBar', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('delays display and completes before hiding', () => {
    vi.useFakeTimers();
    const { container, rerender } = render(<TopLoadingBar active />);
    const bar = container.querySelector('.global-loading-bar');

    expect(bar?.getAttribute('data-phase')).toBe('hidden');

    act(() => vi.advanceTimersByTime(119));
    expect(bar?.getAttribute('data-phase')).toBe('hidden');

    act(() => vi.advanceTimersByTime(1));
    expect(bar?.getAttribute('data-phase')).toBe('loading');
    expect(bar?.getAttribute('role')).toBe('progressbar');

    rerender(<TopLoadingBar active={false} />);
    expect(bar?.getAttribute('data-phase')).toBe('complete');

    act(() => vi.advanceTimersByTime(180));
    expect(bar?.getAttribute('data-phase')).toBe('hidden');
    expect(bar?.getAttribute('role')).toBeNull();
  });

  it('does not flash for operations shorter than the delay', () => {
    vi.useFakeTimers();
    const { container, rerender } = render(<TopLoadingBar active />);
    const bar = container.querySelector('.global-loading-bar');

    act(() => vi.advanceTimersByTime(80));
    rerender(<TopLoadingBar active={false} />);
    act(() => vi.runAllTimers());

    expect(bar?.getAttribute('data-phase')).toBe('hidden');
  });

  it('returns to loading when another operation starts while completing', () => {
    vi.useFakeTimers();
    const { container, rerender } = render(<TopLoadingBar active />);
    const bar = container.querySelector('.global-loading-bar');

    act(() => vi.advanceTimersByTime(120));
    rerender(<TopLoadingBar active={false} />);
    expect(bar?.getAttribute('data-phase')).toBe('complete');

    rerender(<TopLoadingBar active />);
    expect(bar?.getAttribute('data-phase')).toBe('loading');

    act(() => vi.advanceTimersByTime(180));
    expect(bar?.getAttribute('data-phase')).toBe('loading');
  });
});
