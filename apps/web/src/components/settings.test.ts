import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const source = readFileSync(resolve(import.meta.dirname, 'settings.tsx'), 'utf8')

describe('settings password section contract', () => {
  it('renders the password change fields and action', () => {
    expect(source).toContain('<CardTitle>Password</CardTitle>')
    expect(source).toContain('<Label htmlFor="current-password">Current Password</Label>')
    expect(source).toContain('<Label htmlFor="new-password">New Password</Label>')
    expect(source).toContain('<Label htmlFor="confirm-new-password">Confirm New Password</Label>')
    expect(source).toContain("'Set Password'")
  })

  it('uses the existing auth changePassword flow with local validation', () => {
    expect(source).toContain('const { changePassword } = useAuth()')
    expect(source).toContain('await changePassword({ currentPassword, newPassword })')
    expect(source).toContain("toast.error('Confirm password tidak cocok')")
    expect(source).toContain("toast.error('New password minimal 8 karakter')")
  })
})
