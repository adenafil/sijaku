import { useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { z } from 'zod'

import { AuthShell } from './auth-shell'
import { Alert, AlertDescription, AlertTitle } from './ui/alert'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Progress } from './ui/progress'
import {
  useClaimInitialAdmin,
  useCompleteInitialSetup,
  useInitialSetupStatus,
  type SetupProgramStudi,
} from '@/integrations/api/initial-setup'
import { academicYearSchema } from '@/lib/academic-year'

const adminSchema = z
  .strictObject({
    name: z.string().trim().min(2, 'Nama minimal 2 karakter'),
    email: z.email('Alamat email tidak valid'),
    password: z.string().min(12, 'Password minimal 12 karakter'),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi password tidak sama',
  })

type AdminFields = z.infer<typeof adminSchema>
type FormErrors = Partial<Record<keyof AdminFields | 'academicYear' | 'programStudis', string>>

function errorMessage(error: unknown) {
  if (!(error instanceof Error)) {
    return 'Terjadi kesalahan. Periksa koneksi lalu coba lagi.'
  }

  const message = error.message.toLowerCase()
  if (message.includes('already claimed') || message.includes('already completed')) {
    return 'Initial setup sudah diklaim atau diselesaikan. Muat ulang halaman untuk melanjutkan.'
  }
  if (message.includes('email') && (message.includes('exist') || message.includes('registered'))) {
    return 'Alamat email tersebut sudah digunakan.'
  }
  if (message.includes('password')) {
    return 'Password belum memenuhi ketentuan keamanan.'
  }

  return 'Proses initial setup belum berhasil. Periksa koneksi lalu coba lagi.'
}

export default function InitialSetupPage() {
  const status = useInitialSetupStatus()
  const claimAdmin = useClaimInitialAdmin()
  const completeSetup = useCompleteInitialSetup()
  const [step, setStep] = useState(0)
  const [admin, setAdmin] = useState<AdminFields>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [academicYear, setAcademicYear] = useState(() => {
    const year = new Date().getFullYear()
    return `${year}/${year + 1}`
  })
  const [semesterType, setSemesterType] = useState<'GANJIL' | 'GENAP'>('GANJIL')
  const [programStudis, setProgramStudis] = useState<SetupProgramStudi[] | null>(null)
  const [errors, setErrors] = useState<FormErrors>({})

  if (status.isPending) {
    return <SetupState title="Menyiapkan instalasi" description="Memeriksa status SIJAKU..." />
  }

  if (status.isError || !status.data) {
    return (
      <SetupState
        title="Setup belum dapat dibuka"
        description="API tidak dapat memastikan keamanan initial setup."
        action={<Button onClick={() => void status.refetch()}>Coba lagi</Button>}
      />
    )
  }

  if (status.data.phase === 'COMPLETED') {
    return (
      <SetupState
        title="Initial setup sudah selesai"
        description="Masuk menggunakan akun yang telah dibuat untuk melanjutkan."
        action={<Button asChild><a href="/login">Ke halaman login</a></Button>}
      />
    )
  }

  const adminClaimed = status.data.phase === 'IN_PROGRESS'
  const effectiveStep = adminClaimed && step === 0 ? 1 : step
  const draftProgramStudis = programStudis ?? [...status.data.templateProgramStudis]
  const steps = ['Administrator', 'Versi akademik', 'Program studi', 'Ringkasan']

  const submitAdmin = async () => {
    const parsed = adminSchema.safeParse(admin)
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [issue.path[0], issue.message])))
      return
    }
    setErrors({})
    try {
      await claimAdmin.mutateAsync({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
      })
      window.location.replace('/setup')
    } catch {
      // Mutation error is rendered below while preserving form values.
    }
  }

  const validateAcademic = () => {
    const result = academicYearSchema.safeParse(academicYear)
    if (!result.success) {
      setErrors({ academicYear: result.error.issues[0]?.message })
      return false
    }
    setAcademicYear(result.data)
    setErrors({})
    return true
  }

  const validateProgramStudis = () => {
    const codes = draftProgramStudis.map((item) => item.code.trim().toUpperCase())
    const valid =
      draftProgramStudis.length > 0 &&
      draftProgramStudis.every(
        (item) => /^[A-Z0-9-]{1,10}$/.test(item.code.trim().toUpperCase()) && item.name.trim().length >= 2,
      ) &&
      new Set(codes).size === codes.length
    setErrors(valid ? {} : { programStudis: 'Isi minimal satu prodi dengan kode unik dan nama yang valid.' })
    return valid
  }

  const finish = async () => {
    const parsedAcademicYear = academicYearSchema.safeParse(academicYear)
    if (!parsedAcademicYear.success) {
      setErrors({ academicYear: parsedAcademicYear.error.issues[0]?.message })
      return
    }
    if (!validateProgramStudis()) return
    try {
      await completeSetup.mutateAsync({
        academicYear: parsedAcademicYear.data,
        semesterType,
        programStudis: draftProgramStudis.map((item) => ({
          code: item.code.trim().toUpperCase(),
          name: item.name.trim(),
        })),
      })
      window.location.replace('/dashboard')
    } catch {
      // Mutation error is rendered below.
    }
  }

  const goNext = () => {
    if (effectiveStep === 0) return void submitAdmin()
    if (effectiveStep === 1 && !validateAcademic()) return
    if (effectiveStep === 2 && !validateProgramStudis()) return
    setProgramStudis(draftProgramStudis)
    setStep(effectiveStep + 1)
  }

  return (
    <AuthShell>
      <div className="w-full max-w-3xl py-6">
        <div className="mb-8">
          <div className="mb-3 flex items-center justify-between gap-4 text-xs font-medium text-muted-foreground">
            <span>INITIAL SETUP</span>
            <span>Langkah {effectiveStep + 1} dari {steps.length}</span>
          </div>
          <Progress value={((effectiveStep + 1) / steps.length) * 100} />
          <div className="mt-3 hidden grid-cols-4 gap-2 text-xs sm:grid">
            {steps.map((label, index) => (
              <span key={label} className={index === effectiveStep ? 'font-semibold text-primary' : 'text-muted-foreground'}>
                {label}
              </span>
            ))}
          </div>
        </div>

        {effectiveStep === 0 ? (
          <AdminStep value={admin} errors={errors} onChange={setAdmin} />
        ) : null}
        {effectiveStep === 1 ? (
          <AcademicStep
            academicYear={academicYear}
            semesterType={semesterType}
            error={errors.academicYear}
            requiresAuthentication={status.data.requiresAuthentication}
            onAcademicYearChange={setAcademicYear}
            onSemesterTypeChange={setSemesterType}
          />
        ) : null}
        {effectiveStep === 2 ? (
          <ProgramStudiStep
            items={draftProgramStudis}
            error={errors.programStudis}
            onChange={(items) => setProgramStudis(items)}
          />
        ) : null}
        {effectiveStep === 3 ? (
          <SummaryStep
            academicYear={academicYear}
            semesterType={semesterType}
            programStudiCount={draftProgramStudis.length}
          />
        ) : null}

        {claimAdmin.isError || completeSetup.isError ? (
          <Alert variant="destructive" className="mt-6" role="alert">
            <AlertTitle>Proses belum berhasil</AlertTitle>
            <AlertDescription>
              {errorMessage(claimAdmin.error ?? completeSetup.error)}
              {completeSetup.error ? ' Jika session berakhir, masuk kembali lalu buka /setup.' : ''}
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="mt-8 flex items-center justify-between border-t pt-5">
          <Button
            type="button"
            variant="ghost"
            disabled={effectiveStep <= (adminClaimed ? 1 : 0)}
            onClick={() => setStep(effectiveStep - 1)}
          >
            <ChevronLeft className="h-4 w-4" /> Kembali
          </Button>
          {effectiveStep < 3 ? (
            <Button type="button" disabled={claimAdmin.isPending} onClick={goNext}>
              {effectiveStep === 0 ? 'Buat administrator' : 'Lanjut'}
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button type="button" disabled={completeSetup.isPending} onClick={() => void finish()}>
              <Check className="h-4 w-4" />
              {completeSetup.isPending ? 'Menyimpan...' : 'Selesaikan setup'}
            </Button>
          )}
        </div>
      </div>
    </AuthShell>
  )
}

function AdminStep({ value, errors, onChange }: { value: AdminFields; errors: FormErrors; onChange: (value: AdminFields) => void }) {
  return (
    <section>
      <StepHeading title="Buat administrator pertama" description="Akun ini memiliki akses penuh untuk mengelola SIJAKU. Setelah dibuat, klaim administrator akan langsung ditutup." />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Nama lengkap" error={errors.name}><Input autoComplete="name" value={value.name} onChange={(event) => onChange({ ...value, name: event.target.value })} /></Field>
        <Field label="Email" error={errors.email}><Input type="email" autoComplete="email" value={value.email} onChange={(event) => onChange({ ...value, email: event.target.value })} /></Field>
        <Field label="Password" error={errors.password}><Input type="password" autoComplete="new-password" value={value.password} onChange={(event) => onChange({ ...value, password: event.target.value })} /></Field>
        <Field label="Konfirmasi password" error={errors.confirmPassword}><Input type="password" autoComplete="new-password" value={value.confirmPassword} onChange={(event) => onChange({ ...value, confirmPassword: event.target.value })} /></Field>
      </div>
    </section>
  )
}

function AcademicStep({ academicYear, semesterType, error, requiresAuthentication, onAcademicYearChange, onSemesterTypeChange }: { academicYear: string; semesterType: 'GANJIL' | 'GENAP'; error?: string; requiresAuthentication: boolean; onAcademicYearChange: (value: string) => void; onSemesterTypeChange: (value: 'GANJIL' | 'GENAP') => void }) {
  return (
    <section>
      <StepHeading title="Versi akademik aktif" description="Data dosen, ruangan, mata kuliah, dan jadwal berikutnya akan dipisahkan berdasarkan versi ini." />
      {requiresAuthentication ? <p className="mb-5 text-sm text-muted-foreground">Administrator sudah dibuat. Jika halaman ini dibuka dari perangkat lain, <a className="font-medium text-primary underline" href="/login?redirect=/setup">masuk terlebih dahulu</a>.</p> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Tahun ajaran" error={error}><Input placeholder="2026/2027" value={academicYear} onChange={(event) => onAcademicYearChange(event.target.value)} /></Field>
        <Field label="Semester">
          <select className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm" value={semesterType} onChange={(event) => onSemesterTypeChange(event.target.value as 'GANJIL' | 'GENAP')}>
            <option value="GANJIL">Ganjil</option><option value="GENAP">Genap</option>
          </select>
        </Field>
      </div>
    </section>
  )
}

function ProgramStudiStep({ items, error, onChange }: { items: SetupProgramStudi[]; error?: string; onChange: (items: SetupProgramStudi[]) => void }) {
  const update = (index: number, patch: Partial<SetupProgramStudi>) => onChange(items.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item))
  return (
    <section>
      <StepHeading title="Program studi institusi" description="Template UISI dapat diedit, dihapus, atau ditambah sebelum disimpan sebagai master data global." />
      <div className="max-h-[48vh] overflow-auto rounded-lg border">
        <div className="grid grid-cols-[110px_1fr_44px] gap-3 border-b bg-muted/50 px-3 py-2 text-xs font-semibold uppercase text-muted-foreground"><span>Kode</span><span>Nama</span><span /></div>
        {items.map((item, index) => (
          <div key={`${index}-${item.code}`} className="grid grid-cols-[110px_1fr_44px] gap-3 border-b p-3 last:border-0">
            <Input aria-label={`Kode prodi ${index + 1}`} value={item.code} maxLength={10} onChange={(event) => update(index, { code: event.target.value.toUpperCase() })} />
            <Input aria-label={`Nama prodi ${index + 1}`} value={item.name} onChange={(event) => update(index, { name: event.target.value })} />
            <Button type="button" size="icon" variant="ghost" aria-label={`Hapus ${item.name}`} onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))}><Trash2 className="h-4 w-4" /></Button>
          </div>
        ))}
      </div>
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
      <Button type="button" variant="outline" className="mt-4" onClick={() => onChange([...items, { code: '', name: '' }])}><Plus className="h-4 w-4" /> Tambah Program Studi</Button>
    </section>
  )
}

function SummaryStep({ academicYear, semesterType, programStudiCount }: { academicYear: string; semesterType: string; programStudiCount: number }) {
  return <section><StepHeading title="Siap menyelesaikan setup" description="Periksa ringkasan instalasi sebelum membuka dashboard." /><div className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3">{[['Administrator', 'Sudah dibuat'], ['Semester aktif', `${academicYear} - ${semesterType === 'GANJIL' ? 'Ganjil' : 'Genap'}`], ['Program studi', `${programStudiCount} data`]].map(([label, value]) => <div key={label} className="bg-card p-5"><p className="text-xs uppercase text-muted-foreground">{label}</p><p className="mt-2 font-semibold">{value}</p></div>)}</div><Alert className="mt-5"><AlertTitle>Langkah berikutnya</AlertTitle><AlertDescription>Setelah masuk ke dashboard, impor data ruangan, dosen, lalu mata kuliah untuk semester aktif.</AlertDescription></Alert></section>
}

function StepHeading({ title, description }: { title: string; description: string }) { return <div className="mb-7"><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p></div> }
function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) { return <div className="space-y-2"><Label>{label}</Label>{children}{error ? <p className="text-xs text-destructive">{error}</p> : null}</div> }
function SetupState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) { return <AuthShell><div className="max-w-md text-center"><h1 className="text-2xl font-bold">{title}</h1><p className="my-4 text-sm text-muted-foreground">{description}</p>{action}</div></AuthShell> }
