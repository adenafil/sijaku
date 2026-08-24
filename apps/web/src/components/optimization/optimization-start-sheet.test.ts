import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const source = readFileSync(
  resolve(import.meta.dirname, 'optimization-start-sheet.tsx'),
  'utf8',
)

describe('optimization start sheet validation contract', () => {
  it('validates fields on blur and renders inline field errors', () => {
    expect(source).toContain('markFieldTouched(')
    expect(source).toContain('validateAndCommitNumericField(')
    expect(source).toContain('role="alert"')
    expect(source).toContain('getFieldError(')
  })

  it('blocks save when zod validation fails and shows the generic toast', () => {
    expect(source).toContain('const validation = validateOptimizationSettingsDraft(advancedDraft)')
    expect(source).toContain('if (!validation.success) {')
    expect(source).toContain('toast.error(OPTIMIZATION_SETTINGS_CLIENT_ERROR_MESSAGE)')
    expect(source).toContain('await onSavePreferences({')
  })

  it('keeps backend save handling outside the sheet and only closes after a successful save', () => {
    expect(source).toContain('await onSavePreferences({')
    expect(source).toContain('setIsSettingsOpen(false)')
    expect(source).not.toContain("toast.error('Failed to save optimization settings')")
  })

  it('keeps the preset dialog footer visible on short viewports', () => {
    expect(source).toContain(
      'flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden sm:max-w-2xl',
    )
    expect(source).toContain(
      'min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain',
    )
    expect(source).toContain('<DialogFooter className="shrink-0 border-t pt-4">')
    expect(source).toContain('className="w-full sm:w-auto"')
    expect(source).toContain('grid gap-3 md:grid-cols-3')
  })
})
