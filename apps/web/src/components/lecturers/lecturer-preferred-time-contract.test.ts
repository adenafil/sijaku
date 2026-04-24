import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const source = readFileSync(
  resolve(import.meta.dirname, 'lecturer-form-dialog.tsx'),
  'utf8',
)

describe('lecturer preferred time contract', () => {
  it('supports the evening preferred time slot range shown in the form', () => {
    expect(source).toContain("{ start: '18.30', end: '19.20' }")
    expect(source).toContain("{ start: '20.10', end: '21.00' }")
    expect(source).toContain('07.30 - 21.00')
  })

  it('does not use the old 07.30-16.40 slot guard', () => {
    expect(source).not.toContain('endSlot > 11')
    expect(source).not.toContain('07.30 - 16.40')
  })

  it('submits current English day enum values and keeps Indonesian aliases', () => {
    expect(source).toContain("{ value: 'FRIDAY', label: 'Friday' }")
    expect(source).not.toContain("{ value: 'JUMAT', label: 'Friday' }")
    expect(source).toContain("['jumat', 'FRIDAY']")
    expect(source).toContain("['friday', 'FRIDAY']")
    expect(source).toContain('dayRaw.trim().toLowerCase()')
  })

  it('does not let lecturer refetch overwrite a dirty preferred time input', () => {
    expect(source).toContain('hasUserEditedFormRef')
    expect(source).toContain('lastHydratedLecturerIdRef')
    expect(source).toContain('if (hasUserEditedFormRef.current) return')
    expect(source).toContain('hasUserEditedFormRef.current = true')
    expect(source).toContain('lastHydratedLecturerIdRef.current === lecturer.id')
  })

  it('keeps submitted preferred time text until preferred time sync finishes', () => {
    expect(source.indexOf('await syncPreferredTimes')).toBeLessThan(source.indexOf('resetForm()'))
  })
})
