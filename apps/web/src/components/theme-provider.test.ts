import { describe, expect, it } from 'vitest'
import { getStoredTheme, getThemeInitScript, resolveAppliedTheme } from '@/components/theme-provider'

function createStorage(valueByKey: Record<string, string | null>): Pick<Storage, 'getItem'> {
  return {
    getItem: (key: string) => valueByKey[key] ?? null,
  }
}

describe('theme-provider helpers', () => {
  it('returns stored theme when localStorage value is valid', () => {
    const storage = createStorage({ 'uctp-theme': 'dark' })
    expect(getStoredTheme('uctp-theme', 'system', storage)).toBe('dark')
  })

  it('falls back to default theme when storage is missing or invalid', () => {
    const missingStorage = createStorage({})
    const invalidStorage = createStorage({ 'uctp-theme': 'blue' })

    expect(getStoredTheme('uctp-theme', 'system', missingStorage)).toBe('system')
    expect(getStoredTheme('uctp-theme', 'system', invalidStorage)).toBe('system')
  })

  it('falls back to default theme when storage is unavailable', () => {
    expect(getStoredTheme('uctp-theme', 'light', null)).toBe('light')
  })

  it('resolves system theme using prefers-dark media query result', () => {
    expect(resolveAppliedTheme('system', true)).toBe('dark')
    expect(resolveAppliedTheme('system', false)).toBe('light')
  })

  it('keeps explicit light/dark theme unchanged', () => {
    expect(resolveAppliedTheme('light', true)).toBe('light')
    expect(resolveAppliedTheme('dark', false)).toBe('dark')
  })

  it('generates init script that uses provided storage key and fallback theme', () => {
    const script = getThemeInitScript('uctp-theme', 'system')

    expect(script).toContain('uctp-theme')
    expect(script).toContain('system')
    expect(script).toContain("prefers-color-scheme: dark")
    expect(script).toContain("root.style.colorScheme = appliedTheme")
  })
})
