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

describe('settings academic version delete contract', () => {
  it('shows delete actions only for inactive versions while keeping active versions protected', () => {
    expect(source).toContain('Active Version')
    expect(source).toContain('Set Active')
    expect(source).toContain('variant="destructive"')
    expect(source).toContain("onClick={() => openDeleteDialog(version.id)}")
    expect(source).toContain('{version.isActive ? (')
    expect(source).not.toContain("onClick={() => openDeleteDialog(generalSettings?.activeVersionId")
  })

  it('wires the dedicated typed confirmation delete dialog', () => {
    expect(source).toContain('SettingsVersionDeleteDialog')
    expect(source).toContain('deleteConfirmationValue')
    expect(source).toContain('const deleteAcademicVersion = useDeleteAcademicVersion()')
    expect(source).toContain('const versionToDelete = useMemo(')
    expect(source).toContain('await deleteAcademicVersion.mutateAsync(versionToDelete.id)')
    expect(source).toContain('toast.success(`Versi dihapus: ${result.semesterLabel}`)')
  })
})
