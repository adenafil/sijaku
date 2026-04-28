import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const reactMock = vi.hoisted(() => {
  let cursor = 0
  let state: unknown[] = []
  let effects: Array<() => void | (() => void)> = []

  return {
    reset() {
      cursor = 0
      state = []
      effects = []
    },
    beginRender() {
      cursor = 0
      effects = []
    },
    runEffects() {
      for (const effect of effects) {
        effect()
      }
    },
    useEffect(effect: () => void | (() => void)) {
      effects.push(effect)
    },
    useState<T>(initialValue: T): [T, (value: T | ((current: T) => T)) => void] {
      const index = cursor
      cursor += 1
      if (state[index] === undefined) {
        state[index] = initialValue
      }

      return [
        state[index] as T,
        (value) => {
          state[index] =
            typeof value === 'function'
              ? (value as (current: T) => T)(state[index] as T)
              : value
        },
      ]
    },
  }
})

vi.mock('react', () => ({
  useEffect: reactMock.useEffect,
  useState: reactMock.useState,
}))

describe('useDebouncedServerSearch', () => {
  beforeEach(() => {
    reactMock.reset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('debounces search changes and resets to page one when applied', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('window', {
      clearTimeout: globalThis.clearTimeout,
      setTimeout: globalThis.setTimeout,
    })
    const { useDebouncedServerSearch } = await import('./use-debounced-server-search')

    let state = renderHook(() =>
      useDebouncedServerSearch({ delayMs: 250, initialPage: 3 }),
    )
    reactMock.runEffects()

    state.setSearchQuery('math')
    state = renderHook(() =>
      useDebouncedServerSearch({ delayMs: 250, initialPage: 3 }),
    )
    reactMock.runEffects()

    expect(state.currentPage).toBe(3)
    expect(state.debouncedSearchQuery).toBe('')
    expect(state.isSearchSettling).toBe(true)

    vi.advanceTimersByTime(250)
    state = renderHook(() =>
      useDebouncedServerSearch({ delayMs: 250, initialPage: 3 }),
    )

    expect(state.currentPage).toBe(1)
    expect(state.debouncedSearchQuery).toBe('math')
    expect(state.isSearchSettling).toBe(false)
  })

  it('resets to page one when the page size changes', async () => {
    const { useDebouncedServerSearch } = await import('./use-debounced-server-search')

    let state = renderHook(() =>
      useDebouncedServerSearch({ initialPage: 4, initialPageSize: 25 }),
    )
    state.setPageSize(50)
    state = renderHook(() =>
      useDebouncedServerSearch({ initialPage: 4, initialPageSize: 25 }),
    )

    expect(state.pageSize).toBe(50)
    expect(state.currentPage).toBe(1)
  })
})

function renderHook<T>(hook: () => T): T {
  reactMock.beginRender()
  return hook()
}
