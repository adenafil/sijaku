import { DashboardHeader } from '@/components/dashboard-header';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useTheme } from '@/components/theme-provider';
import { SettingsVersionDeleteDialog } from '@/components/settings-version-delete-dialog';
import {
  type AcademicVersion,
  useAcademicVersions,
  useActivateAcademicVersion,
  useCreateAcademicVersion,
  useDeleteAcademicVersion,
  useGeneralSettings,
  useIntegrationSettings,
  useSecuritySettings,
  useRegenerateIntegrationApiKey,
  useUpdateSecuritySettings,
  useUpdateAcademicVersion,
  type SemesterType,
} from '@/integrations/api/settings';
import { useAuth } from '@/hooks/use-auth';
import {
  formatAcademicPdfTitle,
  formatSemesterLabel,
  formatSemesterTypeLabel,
} from '@/lib/academic-version';
import { academicYearSchema } from '@/lib/academic-year';
import { toast } from 'sonner';
import { useEffect, useMemo, useState } from 'react';
import {
  Moon,
  Sun,
  Monitor,
  Settings2,
  LockKeyhole,
  Loader2,
  Plus,
  CheckCircle2,
  Trash2,
  KeyRound,
  Copy,
  RefreshCw,
  Pencil,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';

const SEMESTER_OPTIONS: Array<{ value: SemesterType; label: string }> = [
  { value: 'GANJIL', label: 'Ganjil' },
  { value: 'GENAP', label: 'Genap' },
];

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { changePassword } = useAuth();
  const { data: generalSettings, isLoading } = useGeneralSettings();
  const { data: integrationSettings } = useIntegrationSettings();
  const { data: securitySettings, isLoading: isLoadingSecuritySettings } =
    useSecuritySettings();
  const { data: versions } = useAcademicVersions();
  const createAcademicVersion = useCreateAcademicVersion();
  const activateAcademicVersion = useActivateAcademicVersion();
  const updateAcademicVersion = useUpdateAcademicVersion();
  const deleteAcademicVersion = useDeleteAcademicVersion();
  const regenerateIntegrationApiKey = useRegenerateIntegrationApiKey();
  const updateSecuritySettings = useUpdateSecuritySettings();
  const [newAcademicYear, setNewAcademicYear] = useState('');
  const [newAcademicYearError, setNewAcademicYearError] = useState('');
  const [newSemesterType, setNewSemesterType] = useState<SemesterType>('GENAP');
  const [editDialogVersionId, setEditDialogVersionId] = useState<string | null>(
    null,
  );
  const [editAcademicYear, setEditAcademicYear] = useState('');
  const [editAcademicYearError, setEditAcademicYearError] = useState('');
  const [editSemesterType, setEditSemesterType] =
    useState<SemesterType>('GENAP');
  const [deleteDialogVersionId, setDeleteDialogVersionId] = useState<
    string | null
  >(null);
  const [deleteConfirmationValue, setDeleteConfirmationValue] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [integrationDialogOpen, setIntegrationDialogOpen] = useState(false);
  const [regenerateDialogOpen, setRegenerateDialogOpen] = useState(false);
  const [revealedApiKey, setRevealedApiKey] = useState<string | null>(null);

  const versionToDelete = useMemo(
    () =>
      (versions ?? []).find(
        (version) => version.id === deleteDialogVersionId,
      ) ?? null,
    [deleteDialogVersionId, versions],
  );

  const versionToEdit = useMemo(
    () =>
      (versions ?? []).find((version) => version.id === editDialogVersionId) ??
      null,
    [editDialogVersionId, versions],
  );

  useEffect(() => {
    if (!generalSettings) return;
    setNewAcademicYear((current) => current || generalSettings.academicYear);
    setNewSemesterType(generalSettings.semesterType);
  }, [generalSettings]);

  const parsedNewAcademicYear = academicYearSchema.safeParse(newAcademicYear);
  const parsedEditAcademicYear = academicYearSchema.safeParse(editAcademicYear);
  const previewSemesterLabel = parsedNewAcademicYear.success
    ? formatSemesterLabel(parsedNewAcademicYear.data, newSemesterType)
    : 'Masukkan tahun ajaran yang valid';
  const previewPdfTitle = parsedNewAcademicYear.success
    ? formatAcademicPdfTitle(parsedNewAcademicYear.data, newSemesterType)
    : 'PDF title akan dihitung otomatis';
  const editPreviewSemesterLabel = parsedEditAcademicYear.success
    ? formatSemesterLabel(parsedEditAcademicYear.data, editSemesterType)
    : 'Masukkan tahun ajaran yang valid';
  const editPreviewPdfTitle = parsedEditAcademicYear.success
    ? formatAcademicPdfTitle(parsedEditAcademicYear.data, editSemesterType)
    : 'PDF title akan dihitung otomatis';

  async function handleCreateVersion() {
    const result = academicYearSchema.safeParse(newAcademicYear);
    if (!result.success) {
      setNewAcademicYearError(
        result.error.issues[0]?.message ?? 'Tahun ajaran tidak valid',
      );
      return;
    }

    try {
      const createdVersion = await createAcademicVersion.mutateAsync({
        academicYear: result.data,
        semesterType: newSemesterType,
      });
      setNewAcademicYear(result.data);
      setNewAcademicYearError('');
      toast.success(`Versi dibuat: ${createdVersion.semesterLabel}`);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Gagal membuat academic version',
      );
    }
  }

  async function handleActivateVersion(id: string) {
    try {
      const result = await activateAcademicVersion.mutateAsync(id);
      toast.success(`Versi aktif diganti ke ${result.semesterLabel}`);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Gagal mengaktifkan academic version',
      );
    }
  }

  function openEditDialog(version: AcademicVersion) {
    setEditDialogVersionId(version.id);
    setEditAcademicYear(version.academicYear);
    setEditAcademicYearError('');
    setEditSemesterType(version.semesterType);
  }

  function closeEditDialog() {
    if (updateAcademicVersion.isPending) return;
    setEditDialogVersionId(null);
    setEditAcademicYear('');
    setEditAcademicYearError('');
    setEditSemesterType('GENAP');
  }

  async function handleUpdateVersion() {
    if (!versionToEdit) return;

    const parsedAcademicYear = academicYearSchema.safeParse(editAcademicYear);
    if (!parsedAcademicYear.success) {
      setEditAcademicYearError(
        parsedAcademicYear.error.issues[0]?.message ??
          'Tahun ajaran tidak valid',
      );
      return;
    }

    try {
      const result = await updateAcademicVersion.mutateAsync({
        id: versionToEdit.id,
        data: {
          academicYear: parsedAcademicYear.data,
          semesterType: editSemesterType,
        },
      });
      setEditAcademicYear(parsedAcademicYear.data);
      setEditAcademicYearError('');
      toast.success(`Versi diperbarui: ${result.semesterLabel}`);
      closeEditDialog();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Gagal memperbarui academic version',
      );
    }
  }

  function openDeleteDialog(id: string) {
    setDeleteDialogVersionId(id);
    setDeleteConfirmationValue('');
  }

  function closeDeleteDialog() {
    if (deleteAcademicVersion.isPending) return;
    setDeleteDialogVersionId(null);
    setDeleteConfirmationValue('');
  }

  async function handleDeleteVersion() {
    if (!versionToDelete) return;

    try {
      const result = await deleteAcademicVersion.mutateAsync(
        versionToDelete.id,
      );
      toast.success(`Versi dihapus: ${result.semesterLabel}`);
      closeDeleteDialog();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Gagal menghapus academic version',
      );
    }
  }

  const isPasswordFormIncomplete =
    !currentPassword || !newPassword || !confirmNewPassword;

  const integrationKeyCreatedAt = formatOptionalDateTime(
    integrationSettings?.keyCreatedAt,
  );
  const integrationKeyLastUsedAt = formatOptionalDateTime(
    integrationSettings?.keyLastUsedAt,
  );

  async function handleRegenerateIntegrationKey() {
    try {
      const result = await regenerateIntegrationApiKey.mutateAsync();
      setRevealedApiKey(result.apiKey);
      setIntegrationDialogOpen(true);
      setRegenerateDialogOpen(false);
      toast.success(
        integrationSettings?.hasActiveKey
          ? 'Integration API key regenerated'
          : 'Integration API key generated',
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Gagal membuat integration API key',
      );
    }
  }

  async function handleCopyIntegrationKey() {
    if (!revealedApiKey) return;

    try {
      await navigator.clipboard.writeText(revealedApiKey);
      toast.success('Integration API key copied');
    } catch {
      toast.error('Gagal menyalin integration API key');
    }
  }

  async function handleChangePassword() {
    if (!currentPassword) {
      toast.error('Current password wajib diisi');
      return;
    }

    if (!newPassword) {
      toast.error('New password wajib diisi');
      return;
    }

    if (newPassword.length < 12) {
      toast.error('New password minimal 12 karakter');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      toast.error('Confirm password tidak cocok');
      return;
    }

    try {
      setIsChangingPassword(true);
      await changePassword({ currentPassword, newPassword });
      toast.success('Password berhasil diperbarui');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Gagal memperbarui password',
      );
    } finally {
      setIsChangingPassword(false);
    }
  }

  async function handlePublicRegistrationChange(enabled: boolean) {
    try {
      await updateSecuritySettings.mutateAsync({
        publicRegistrationEnabled: enabled,
      });
      toast.success(
        enabled
          ? 'Pendaftaran publik sementara diaktifkan'
          : 'Pendaftaran publik dinonaktifkan',
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Gagal memperbarui keamanan akun',
      );
    }
  }

  return (
    <>
      <DashboardHeader
        title="Settings"
        description="Application configuration"
      />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-3xl space-y-6">
          {/* Appearance Settings */}
          <Card className="border-border/60 shadow-sm">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-2">
                  <ShieldCheck className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <CardTitle>Account Security</CardTitle>
                  <CardDescription>
                    Kontrol akses pembuatan akun baru ke aplikasi.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start justify-between gap-6 rounded-xl border border-border/60 bg-secondary/30 p-4">
                <div className="space-y-1">
                  <Label
                    htmlFor="public-registration"
                    className="text-sm font-semibold"
                  >
                    Public API registration
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Secara default akun hanya dibuat admin melalui halaman
                    Users.
                  </p>
                </div>
                <Switch
                  id="public-registration"
                  checked={securitySettings?.publicRegistrationEnabled ?? false}
                  disabled={
                    isLoadingSecuritySettings ||
                    updateSecuritySettings.isPending
                  }
                  onCheckedChange={(enabled) => {
                    void handlePublicRegistrationChange(enabled);
                  }}
                  aria-label="Toggle public account registration"
                />
              </div>

              {securitySettings?.publicRegistrationEnabled ? (
                <div className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-900 dark:text-amber-100">
                  <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />
                  <p className="text-sm">
                    Endpoint pendaftaran publik sedang terbuka. Aktifkan hanya
                    selama periode pendaftaran yang diawasi, lalu nonaktifkan
                    kembali.
                  </p>
                </div>
              ) : null}

              <p className="text-xs text-muted-foreground">
                Sign-in dibatasi 10 percobaan per menit dan sign-up 3 percobaan
                per menit per sumber. Password baru wajib minimal 12 karakter.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 shadow-sm">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-primary/10 border border-primary/20">
                  <Monitor className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <CardTitle>Appearance</CardTitle>
                  <CardDescription>
                    Customize the look and feel of the application
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <Label className="text-sm font-medium">Theme</Label>
                <div className="grid grid-cols-3 gap-3">
                  <button
                    onClick={() => setTheme('light')}
                    className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 ${
                      theme === 'light'
                        ? 'border-primary bg-primary/5'
                        : 'border-border/60 hover:border-primary/30 hover:bg-muted/50'
                    }`}
                  >
                    <Sun
                      className={`h-6 w-6 ${theme === 'light' ? 'text-primary' : 'text-muted-foreground'}`}
                    />
                    <span
                      className={`text-sm font-medium ${theme === 'light' ? 'text-foreground' : 'text-muted-foreground'}`}
                    >
                      Light
                    </span>
                  </button>

                  <button
                    onClick={() => setTheme('dark')}
                    className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 ${
                      theme === 'dark'
                        ? 'border-primary bg-primary/5'
                        : 'border-border/60 hover:border-primary/30 hover:bg-muted/50'
                    }`}
                  >
                    <Moon
                      className={`h-6 w-6 ${theme === 'dark' ? 'text-primary' : 'text-muted-foreground'}`}
                    />
                    <span
                      className={`text-sm font-medium ${theme === 'dark' ? 'text-foreground' : 'text-muted-foreground'}`}
                    >
                      Dark
                    </span>
                  </button>

                  <button
                    onClick={() => setTheme('system')}
                    className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 ${
                      theme === 'system'
                        ? 'border-primary bg-primary/5'
                        : 'border-border/60 hover:border-primary/30 hover:bg-muted/50'
                    }`}
                  >
                    <Monitor
                      className={`h-6 w-6 ${theme === 'system' ? 'text-primary' : 'text-muted-foreground'}`}
                    />
                    <span
                      className={`text-sm font-medium ${theme === 'system' ? 'text-foreground' : 'text-muted-foreground'}`}
                    >
                      System
                    </span>
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* General Settings */}
          <Card className="border-border/60 shadow-sm">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-chart-1/10 border border-chart-1/20">
                  <Settings2 className="h-5 w-5 text-chart-1" />
                </div>
                <div>
                  <CardTitle>General Settings</CardTitle>
                  <CardDescription>
                    Configure basic application settings
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="rounded-xl border border-border/60 bg-secondary/30 p-4">
                <p className="text-sm font-medium text-foreground">
                  {generalSettings?.semesterLabel ?? 'Semester Aktif'}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  PDF title: {generalSettings?.pdfTitle ?? 'Jadwal Perkuliahan'}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="academic-year">Tahun Ajaran</Label>
                <Input
                  id="academic-year"
                  value={newAcademicYear}
                  onChange={(event) => {
                    setNewAcademicYear(event.target.value);
                    setNewAcademicYearError('');
                  }}
                  placeholder="2026/2027"
                  autoComplete="off"
                  aria-invalid={Boolean(newAcademicYearError)}
                  aria-describedby="academic-year-help"
                  disabled={isLoading}
                  className="w-full max-w-sm bg-secondary/50 border-border/60"
                />
                <p
                  id="academic-year-help"
                  className={
                    newAcademicYearError
                      ? 'text-xs text-destructive'
                      : 'text-xs text-muted-foreground'
                  }
                >
                  {newAcademicYearError || 'Format: YYYY/YYYY'}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="semester-type">Tipe Semester</Label>
                <Select
                  value={newSemesterType}
                  onValueChange={(value) =>
                    setNewSemesterType(value as SemesterType)
                  }
                  disabled={isLoading}
                >
                  <SelectTrigger
                    id="semester-type"
                    className="w-full max-w-sm bg-secondary/50 border-border/60"
                  >
                    <SelectValue placeholder="Pilih tipe semester" />
                  </SelectTrigger>
                  <SelectContent>
                    {SEMESTER_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="rounded-xl border border-border/60 bg-secondary/30 p-4">
                <p className="text-sm font-medium text-foreground">
                  {previewSemesterLabel}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  PDF title: {previewPdfTitle}
                </p>
              </div>
              <div className="flex justify-end">
                <Button
                  onClick={handleCreateVersion}
                  disabled={
                    createAcademicVersion.isPending || !newAcademicYear.trim()
                  }
                  className="bg-gradient-to-r from-primary to-primary/90 hover:opacity-90 shadow-lg shadow-primary/20"
                >
                  <Plus className="h-4 w-4" />
                  {createAcademicVersion.isPending
                    ? 'Creating...'
                    : 'New Version'}
                </Button>
              </div>
              <div className="space-y-3 border-t border-border/60 pt-6">
                {(versions ?? []).map((version) => (
                  <div
                    key={version.id}
                    className="flex flex-col gap-3 rounded-xl border border-border/60 bg-background/80 p-4 md:flex-row md:items-center md:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-foreground">
                          {version.academicYear}
                        </p>
                        <Badge
                          variant="outline"
                          className="border-border/60 bg-secondary/40"
                        >
                          {formatSemesterTypeLabel(version.semesterType)}
                        </Badge>
                        {version.isActive ? (
                          <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Active
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-sm text-foreground">
                        {version.semesterLabel}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        PDF title: {version.pdfTitle}
                      </p>
                    </div>

                    {version.isActive ? (
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={
                            updateAcademicVersion.isPending ||
                            deleteAcademicVersion.isPending
                          }
                          onClick={() => openEditDialog(version)}
                        >
                          <Pencil className="h-4 w-4" />
                          Edit
                        </Button>
                        <Button variant="secondary" disabled>
                          Active Version
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={
                            activateAcademicVersion.isPending ||
                            updateAcademicVersion.isPending ||
                            deleteAcademicVersion.isPending
                          }
                          onClick={() => openEditDialog(version)}
                        >
                          <Pencil className="h-4 w-4" />
                          Edit
                        </Button>
                        <Button
                          disabled={
                            activateAcademicVersion.isPending ||
                            updateAcademicVersion.isPending ||
                            deleteAcademicVersion.isPending
                          }
                          onClick={() => handleActivateVersion(version.id)}
                          className="bg-gradient-to-r from-chart-1 to-chart-1/90 hover:opacity-90"
                        >
                          Set Active
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          disabled={
                            activateAcademicVersion.isPending ||
                            updateAcademicVersion.isPending ||
                            deleteAcademicVersion.isPending
                          }
                          onClick={() => openDeleteDialog(version.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 shadow-sm">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-chart-3/10 border border-chart-3/20">
                  <KeyRound className="h-5 w-5 text-chart-3" />
                </div>
                <div>
                  <CardTitle>Integration API</CardTitle>
                  <CardDescription>
                    Generate a one-time server key for SIAKAD or room-booking
                    integration.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="rounded-xl border border-border/60 bg-secondary/30 p-4 space-y-2">
                <p className="text-sm font-medium text-foreground">
                  {integrationSettings?.hasActiveKey
                    ? 'An active integration key is configured.'
                    : 'No integration key has been generated yet.'}
                </p>
                <p className="text-sm text-muted-foreground">
                  Setelah generate, key hanya ditampilkan sekali. Jika hilang,
                  Anda harus regenerate dan key lama langsung tidak berlaku.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-border/60 bg-background/80 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                    Key Preview
                  </p>
                  <p className="mt-2 font-mono text-sm text-foreground">
                    {integrationSettings?.keyPreview ?? 'Belum tersedia'}
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/80 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                    Last Used
                  </p>
                  <p className="mt-2 text-sm text-foreground">
                    {integrationKeyLastUsedAt}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Created: {integrationKeyCreatedAt}
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  type="button"
                  onClick={() => {
                    if (integrationSettings?.hasActiveKey) {
                      setRegenerateDialogOpen(true);
                      return;
                    }

                    void handleRegenerateIntegrationKey();
                  }}
                  disabled={regenerateIntegrationApiKey.isPending}
                  className="bg-gradient-to-r from-chart-3 to-chart-3/90 hover:opacity-90 shadow-lg shadow-chart-3/20"
                >
                  {regenerateIntegrationApiKey.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : integrationSettings?.hasActiveKey ? (
                    <RefreshCw className="h-4 w-4" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  {integrationSettings?.hasActiveKey
                    ? 'Regenerate Key'
                    : 'Generate Key'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 shadow-sm">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-chart-4/10 border border-chart-4/20">
                  <LockKeyhole className="h-5 w-5 text-chart-4" />
                </div>
                <div>
                  <CardTitle>Password</CardTitle>
                  <CardDescription>
                    Perbarui password akun untuk menjaga keamanan akses Anda
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="current-password">Current Password</Label>
                <Input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  placeholder="Masukkan password saat ini"
                  disabled={isChangingPassword}
                  className="max-w-sm bg-secondary/50 border-border/60"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-password">New Password</Label>
                <Input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  placeholder="Masukkan password baru"
                  disabled={isChangingPassword}
                  className="max-w-sm bg-secondary/50 border-border/60"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-new-password">
                  Confirm New Password
                </Label>
                <Input
                  id="confirm-new-password"
                  type="password"
                  value={confirmNewPassword}
                  onChange={(event) =>
                    setConfirmNewPassword(event.target.value)
                  }
                  placeholder="Ulangi password baru"
                  disabled={isChangingPassword}
                  className="max-w-sm bg-secondary/50 border-border/60"
                />
              </div>
              <div className="rounded-xl border border-border/60 bg-secondary/30 p-4">
                <p className="text-sm font-medium text-foreground">
                  Password requirements
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Gunakan minimal 12 karakter dan pastikan confirm password sama
                  dengan password baru.
                </p>
              </div>
              <div className="flex justify-end">
                <Button
                  onClick={handleChangePassword}
                  disabled={isChangingPassword || isPasswordFormIncomplete}
                  className="bg-gradient-to-r from-chart-4 to-chart-4/90 hover:opacity-90 shadow-lg shadow-chart-4/20"
                >
                  {isChangingPassword ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LockKeyhole className="h-4 w-4" />
                  )}
                  {isChangingPassword ? 'Updating...' : 'Set Password'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
      <SettingsVersionDeleteDialog
        isOpen={!!versionToDelete}
        version={versionToDelete}
        confirmationValue={deleteConfirmationValue}
        onConfirmationValueChange={setDeleteConfirmationValue}
        onClose={closeDeleteDialog}
        onConfirm={handleDeleteVersion}
        isDeleting={deleteAcademicVersion.isPending}
      />
      <Dialog
        open={!!versionToEdit}
        onOpenChange={(open) => {
          if (!open) {
            closeEditDialog();
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Academic Version</DialogTitle>
            <DialogDescription>
              Perbarui tahun ajaran dan tipe semester. Label semester dan PDF
              title akan dihitung otomatis.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-academic-year">Tahun Ajaran</Label>
              <Input
                id="edit-academic-year"
                value={editAcademicYear}
                onChange={(event) => {
                  setEditAcademicYear(event.target.value);
                  setEditAcademicYearError('');
                }}
                placeholder="2026/2027"
                autoComplete="off"
                aria-invalid={Boolean(editAcademicYearError)}
                aria-describedby="edit-academic-year-help"
                disabled={updateAcademicVersion.isPending}
                className="w-full bg-secondary/50 border-border/60"
              />
              <p
                id="edit-academic-year-help"
                className={
                  editAcademicYearError
                    ? 'text-xs text-destructive'
                    : 'text-xs text-muted-foreground'
                }
              >
                {editAcademicYearError || 'Format: YYYY/YYYY'}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-semester-type">Tipe Semester</Label>
              <Select
                value={editSemesterType}
                onValueChange={(value) =>
                  setEditSemesterType(value as SemesterType)
                }
                disabled={updateAcademicVersion.isPending}
              >
                <SelectTrigger
                  id="edit-semester-type"
                  className="w-full bg-secondary/50 border-border/60"
                >
                  <SelectValue placeholder="Pilih tipe semester" />
                </SelectTrigger>
                <SelectContent>
                  {SEMESTER_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-xl border border-border/60 bg-secondary/30 p-4">
              <p className="text-sm font-medium text-foreground">
                {editPreviewSemesterLabel}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                PDF title: {editPreviewPdfTitle}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={closeEditDialog}
              disabled={updateAcademicVersion.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleUpdateVersion}
              disabled={
                updateAcademicVersion.isPending || !editAcademicYear.trim()
              }
            >
              {updateAcademicVersion.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={integrationDialogOpen}
        onOpenChange={(open) => {
          setIntegrationDialogOpen(open);
          if (!open) {
            setRevealedApiKey(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Integration API Key</DialogTitle>
            <DialogDescription>
              Copy this key now. It will not be visible again after this dialog
              is closed.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-950 dark:text-amber-100">
              Key ini dipakai oleh sistem eksternal. Simpan di password manager
              atau secret store internal kampus sebelum menutup dialog.
            </div>
            <div className="rounded-xl border border-border/60 bg-secondary/40 p-4 font-mono text-sm break-all">
              {revealedApiKey}
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleCopyIntegrationKey}
            >
              <Copy className="h-4 w-4" />
              Copy Key
            </Button>
            <Button
              type="button"
              onClick={() => setIntegrationDialogOpen(false)}
            >
              I have saved this key
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={regenerateDialogOpen}
        onOpenChange={setRegenerateDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Regenerate integration key?</AlertDialogTitle>
            <AlertDialogDescription>
              Key lama akan langsung tidak berlaku. Pastikan staff IT
              memperbarui konfigurasi integrasi setelah key baru dibuat.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={regenerateIntegrationApiKey.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                void handleRegenerateIntegrationKey();
              }}
              disabled={regenerateIntegrationApiKey.isPending}
            >
              {regenerateIntegrationApiKey.isPending
                ? 'Regenerating...'
                : 'Regenerate Key'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function formatOptionalDateTime(value?: string | null) {
  if (!value) {
    return 'Belum pernah';
  }

  return new Date(value).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}
