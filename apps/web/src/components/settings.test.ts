import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(
  resolve(import.meta.dirname, 'settings.tsx'),
  'utf8',
);

describe('settings password section contract', () => {
  it('renders the password change fields and action', () => {
    expect(source).toContain('<CardTitle>Password</CardTitle>');
    expect(source).toContain(
      '<Label htmlFor="current-password">Current Password</Label>',
    );
    expect(source).toContain(
      '<Label htmlFor="new-password">New Password</Label>',
    );
    expect(source).toMatch(
      /<Label htmlFor="confirm-new-password">\s*Confirm New Password\s*<\/Label>/,
    );
    expect(source).toContain("'Set Password'");
  });

  it('uses the existing auth changePassword flow with local validation', () => {
    expect(source).toContain('const { changePassword } = useAuth()');
    expect(source).toContain(
      'await changePassword({ currentPassword, newPassword })',
    );
    expect(source).toContain("toast.error('Confirm password tidak cocok')");
    expect(source).toContain("toast.error('New password minimal 12 karakter')");
  });
});

describe('settings academic version delete contract', () => {
  it('shows delete actions only for inactive versions while keeping active versions protected', () => {
    expect(source).toContain('Active Version');
    expect(source).toContain('Set Active');
    expect(source).toContain('variant="destructive"');
    expect(source).toContain('onClick={() => openDeleteDialog(version.id)}');
    expect(source).toContain('{version.isActive ? (');
    expect(source).not.toContain(
      'onClick={() => openDeleteDialog(generalSettings?.activeVersionId',
    );
  });

  it('wires the dedicated typed confirmation delete dialog', () => {
    expect(source).toContain('SettingsVersionDeleteDialog');
    expect(source).toContain('deleteConfirmationValue');
    expect(source).toContain(
      'const deleteAcademicVersion = useDeleteAcademicVersion()',
    );
    expect(source).toContain('const versionToDelete = useMemo(');
    expect(source).toMatch(
      /await deleteAcademicVersion\.mutateAsync\(\s*versionToDelete\.id,?\s*\)/,
    );
    expect(source).toContain(
      'toast.success(`Versi dihapus: ${result.semesterLabel}`)',
    );
  });
});

describe('settings academic version edit contract', () => {
  it('shows edit actions for both active and inactive versions', () => {
    expect(source).toContain('useUpdateAcademicVersion()');
    expect(source).toContain('Edit Academic Version');
    expect(source).toContain('Save Changes');
    expect(source).toContain('onClick={() => openEditDialog(version)}');
    expect(source).toContain('const versionToEdit = useMemo(');
  });

  it('updates the selected version with derived preview copy', () => {
    expect(source).toContain('await updateAcademicVersion.mutateAsync({');
    expect(source).toContain(
      'formatSemesterLabel(editAcademicYear, editSemesterType)',
    );
    expect(source).toContain(
      'formatAcademicPdfTitle(editAcademicYear, editSemesterType)',
    );
    expect(source).toContain(
      'toast.success(`Versi diperbarui: ${result.semesterLabel}`)',
    );
  });
});

describe('settings integration key contract', () => {
  it('renders the integration key management section with one-time reveal messaging', () => {
    expect(source).toContain('<CardTitle>Integration API</CardTitle>');
    expect(source).toContain('useIntegrationSettings()');
    expect(source).toContain('useRegenerateIntegrationApiKey()');
    expect(source).toContain('Integration API Key');
    expect(source).toMatch(
      /It will not be visible again after this dialog\s+is closed\./,
    );
    expect(source).toContain("'Regenerate Key'");
    expect(source).toContain("'Generate Key'");
  });

  it('warns that regeneration invalidates the previous key and exposes copy flow', () => {
    expect(source).toContain('Key lama akan langsung tidak berlaku.');
    expect(source).toContain(
      'await navigator.clipboard.writeText(revealedApiKey)',
    );
    expect(source).toContain('setRevealedApiKey(null)');
    expect(source).toContain('Copy Key');
    expect(source).toContain('I have saved this key');
  });
});
