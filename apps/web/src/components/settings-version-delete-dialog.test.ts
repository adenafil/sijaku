import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const source = readFileSync(resolve(import.meta.dirname, 'settings-version-delete-dialog.tsx'), 'utf8')

describe('settings version delete dialog contract', () => {
  it('includes destructive warning copy about deleting all semester data', () => {
    expect(source).toContain('Delete Academic Version')
    expect(source).toContain('will permanently remove the academic version and all data for that semester')
    expect(source).toContain('including imported master data, schedules, and optimization results')
    expect(source).toContain('This action cannot be undone.')
  })

  it('requires exact typed semester confirmation before enabling deletion', () => {
    expect(source).toContain('const isConfirmationMatched = confirmationValue === semesterLabel')
    expect(source).toContain('Type <strong>{semesterLabel}</strong> to confirm deletion.')
    expect(source).toContain('disabled={!version || !isConfirmationMatched || isDeleting}')
  })
})
