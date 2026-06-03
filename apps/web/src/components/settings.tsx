import { DashboardHeader } from '@/components/dashboard-header'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useTheme } from '@/components/theme-provider'
import { useGeneralSettings, useUpdateGeneralSettings, type SemesterType } from '@/integrations/api/settings'
import { useAuth } from '@/hooks/use-auth'
import { toast } from 'sonner'
import { useEffect, useMemo, useState } from 'react'
import { Moon, Sun, Monitor, Settings2, Save, LockKeyhole, Loader2 } from 'lucide-react'

const SEMESTER_OPTIONS: Array<{ value: SemesterType; label: string }> = [
  { value: 'GANJIL', label: 'Ganjil' },
  { value: 'GENAP', label: 'Genap' },
]

function toSemesterLabel(academicYear: string, semesterType: SemesterType) {
  const semesterLabel = semesterType === 'GANJIL' ? 'Ganjil' : 'Genap'
  return `Semester ${semesterLabel} ${academicYear}`
}

function toPdfTitle(academicYear: string, semesterType: SemesterType) {
  const semesterLabel = semesterType === 'GANJIL' ? 'Ganjil' : 'Genap'
  return `Jadwal Perkuliahan TA ${academicYear.replace('/', '-')} ${semesterLabel}`
}

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const { changePassword } = useAuth()
  const { data, isLoading } = useGeneralSettings()
  const updateGeneralSettings = useUpdateGeneralSettings()
  const [academicYear, setAcademicYear] = useState('')
  const [semesterType, setSemesterType] = useState<SemesterType>('GENAP')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [isChangingPassword, setIsChangingPassword] = useState(false)

  useEffect(() => {
    if (!data) return
    setAcademicYear(data.academicYear)
    setSemesterType(data.semesterType)
  }, [data])

  const academicYearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear()
    const generated = Array.from({ length: 8 }, (_, index) => {
      const year = currentYear - 2 + index
      return `${year}/${year + 1}`
    })

    if (data?.academicYear && !generated.includes(data.academicYear)) {
      generated.push(data.academicYear)
    }

    return generated.sort((left, right) => left.localeCompare(right))
  }, [data?.academicYear])

  const previewSemesterLabel = academicYear
    ? toSemesterLabel(academicYear, semesterType)
    : data?.semesterLabel ?? 'Semester Aktif'
  const previewPdfTitle = academicYear
    ? toPdfTitle(academicYear, semesterType)
    : data?.pdfTitle ?? 'Jadwal Perkuliahan'

  async function handleSave() {
    if (!academicYear) {
      toast.error('Pilih tahun ajaran terlebih dahulu')
      return
    }

    try {
      const result = await updateGeneralSettings.mutateAsync({
        academicYear,
        semesterType,
      })
      toast.success(`General settings disimpan: ${result.semesterLabel}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal menyimpan general settings')
    }
  }

  const isPasswordFormIncomplete = !currentPassword || !newPassword || !confirmNewPassword

  async function handleChangePassword() {
    if (!currentPassword) {
      toast.error('Current password wajib diisi')
      return
    }

    if (!newPassword) {
      toast.error('New password wajib diisi')
      return
    }

    if (newPassword.length < 8) {
      toast.error('New password minimal 8 karakter')
      return
    }

    if (newPassword !== confirmNewPassword) {
      toast.error('Confirm password tidak cocok')
      return
    }

    try {
      setIsChangingPassword(true)
      await changePassword({ currentPassword, newPassword })
      toast.success('Password berhasil diperbarui')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal memperbarui password')
    } finally {
      setIsChangingPassword(false)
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
                      <Sun className={`h-6 w-6 ${theme === 'light' ? 'text-primary' : 'text-muted-foreground'}`} />
                      <span className={`text-sm font-medium ${theme === 'light' ? 'text-foreground' : 'text-muted-foreground'}`}>Light</span>
                    </button>
                    
                    <button
                      onClick={() => setTheme('dark')}
                      className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 ${
                        theme === 'dark' 
                          ? 'border-primary bg-primary/5' 
                          : 'border-border/60 hover:border-primary/30 hover:bg-muted/50'
                      }`}
                    >
                      <Moon className={`h-6 w-6 ${theme === 'dark' ? 'text-primary' : 'text-muted-foreground'}`} />
                      <span className={`text-sm font-medium ${theme === 'dark' ? 'text-foreground' : 'text-muted-foreground'}`}>Dark</span>
                    </button>
                    
                    <button
                      onClick={() => setTheme('system')}
                      className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 ${
                        theme === 'system' 
                          ? 'border-primary bg-primary/5' 
                          : 'border-border/60 hover:border-primary/30 hover:bg-muted/50'
                      }`}
                    >
                      <Monitor className={`h-6 w-6 ${theme === 'system' ? 'text-primary' : 'text-muted-foreground'}`} />
                      <span className={`text-sm font-medium ${theme === 'system' ? 'text-foreground' : 'text-muted-foreground'}`}>System</span>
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
                <div className="space-y-2">
                  <Label htmlFor="academic-year">Tahun Ajaran</Label>
                  <Select value={academicYear} onValueChange={setAcademicYear} disabled={isLoading}>
                    <SelectTrigger id="academic-year" className="w-full max-w-sm bg-secondary/50 border-border/60">
                      <SelectValue placeholder="Pilih tahun ajaran" />
                    </SelectTrigger>
                    <SelectContent>
                      {academicYearOptions.map((option) => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="semester-type">Tipe Semester</Label>
                  <Select
                    value={semesterType}
                    onValueChange={(value) => setSemesterType(value as SemesterType)}
                    disabled={isLoading}
                  >
                    <SelectTrigger id="semester-type" className="w-full max-w-sm bg-secondary/50 border-border/60">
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
                    onClick={handleSave}
                    disabled={updateGeneralSettings.isPending || !academicYear}
                    className="bg-gradient-to-r from-primary to-primary/90 hover:opacity-90 shadow-lg shadow-primary/20"
                  >
                    <Save className="h-4 w-4" />
                    {updateGeneralSettings.isPending ? 'Saving...' : 'Save Changes'}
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
                  <Label htmlFor="confirm-new-password">Confirm New Password</Label>
                  <Input
                    id="confirm-new-password"
                    type="password"
                    value={confirmNewPassword}
                    onChange={(event) => setConfirmNewPassword(event.target.value)}
                    placeholder="Ulangi password baru"
                    disabled={isChangingPassword}
                    className="max-w-sm bg-secondary/50 border-border/60"
                  />
                </div>
                <div className="rounded-xl border border-border/60 bg-secondary/30 p-4">
                  <p className="text-sm font-medium text-foreground">Password requirements</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Gunakan minimal 8 karakter dan pastikan confirm password sama dengan password baru.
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
    </>
  )
}
