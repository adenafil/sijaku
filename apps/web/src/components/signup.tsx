import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  RefreshCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';

import { AuthShell } from '@/components/auth-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/use-auth';
import { usePublicRegistrationStatus } from '@/integrations/api/settings/settings.hooks';
import { getSignUpErrorMessage, SignUpError } from '@/lib/auth-state';

export const signUpFormSchema = z
  .strictObject({
    name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(255),
    email: z.string().email('Masukkan alamat email yang valid.'),
    password: z
      .string()
      .min(12, 'Password minimal 12 karakter.')
      .max(128),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi password tidak cocok.',
  });

type FormField = keyof z.infer<typeof signUpFormSchema>;
type FormErrors = Partial<Record<FormField, string>>;

function RegistrationLoading() {
  return (
    <div className="w-full max-w-sm" aria-label="Memuat status registrasi">
      <Skeleton className="mb-3 h-8 w-44" />
      <Skeleton className="mb-8 h-4 w-full" />
      <div className="space-y-5">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
        <Skeleton className="h-11 w-full" />
      </div>
    </div>
  );
}

function RegistrationState({
  unavailable,
  onRetry,
}: {
  unavailable?: boolean;
  onRetry?: () => void;
}) {
  return (
    <div className="w-full max-w-sm">
      <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
        {unavailable ? (
          <RefreshCcw className="h-5 w-5" aria-hidden="true" />
        ) : (
          <LockKeyhole className="h-5 w-5" aria-hidden="true" />
        )}
      </div>
      <h2 className="mb-2 text-2xl font-bold text-foreground">
        {unavailable
          ? 'Status registrasi belum tersedia'
          : 'Registrasi sedang ditutup'}
      </h2>
      <p className="mb-8 text-sm leading-relaxed text-muted-foreground">
        {unavailable
          ? 'SIJAKU belum dapat memeriksa ketersediaan registrasi. Coba lagi atau masuk menggunakan akun yang sudah ada.'
          : 'Pembuatan akun publik sedang dinonaktifkan. Hubungi administrator SIJAKU jika Anda memerlukan akses.'}
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        {unavailable && onRetry ? (
          <Button type="button" onClick={onRetry} className="h-11 flex-1">
            <RefreshCcw className="h-4 w-4" aria-hidden="true" />
            Coba lagi
          </Button>
        ) : null}
        <Button
          asChild
          variant={unavailable ? 'outline' : 'default'}
          className="h-11 flex-1"
        >
          <Link
            to="/login"
            search={{ redirect: undefined, reason: undefined }}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Kembali ke login
          </Link>
        </Button>
      </div>
    </div>
  );
}

export default function SignUpPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [submissionError, setSubmissionError] = useState('');
  const [closedByServer, setClosedByServer] = useState(false);

  const { signUp, isSigningUp } = useAuth();
  const registrationStatus = usePublicRegistrationStatus();

  if (registrationStatus.isPending) {
    return (
      <AuthShell>
        <RegistrationLoading />
      </AuthShell>
    );
  }

  if (registrationStatus.isError) {
    return (
      <AuthShell>
        <RegistrationState
          unavailable
          onRetry={() => void registrationStatus.refetch()}
        />
      </AuthShell>
    );
  }

  if (
    closedByServer ||
    registrationStatus.data?.publicRegistrationEnabled !== true
  ) {
    return (
      <AuthShell>
        <RegistrationState />
      </AuthShell>
    );
  }

  const clearFieldError = (field: FormField) => {
    setFormErrors((current) => ({ ...current, [field]: undefined }));
    setSubmissionError('');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmissionError('');

    const parsed = signUpFormSchema.safeParse({
      name,
      email,
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      const nextErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as FormField | undefined;
        if (field && !nextErrors[field]) {
          nextErrors[field] = issue.message;
        }
      }
      setFormErrors(nextErrors);
      return;
    }

    setFormErrors({});

    try {
      await signUp({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
      });
      toast.success('Akun berhasil dibuat. Selamat datang di SIJAKU!');
      window.location.replace('/dashboard');
    } catch (error) {
      if (
        error instanceof SignUpError &&
        error.code === 'REGISTRATION_DISABLED'
      ) {
        setClosedByServer(true);
        return;
      }
      setSubmissionError(getSignUpErrorMessage(error));
    }
  };

  return (
    <AuthShell>
      <div className="w-full max-w-sm py-4">
        <div className="mb-7">
          <h2 className="mb-2 text-2xl font-bold text-foreground">
            Buat Akun Operator
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Daftarkan akun untuk mengakses workflow penjadwalan akademik
            SIJAKU.
          </p>
        </div>

        {submissionError ? (
          <div
            id="signup-error"
            role="alert"
            aria-live="polite"
            className="mb-6 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {submissionError}
          </div>
        ) : null}

        <form className="space-y-4" noValidate onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="signup-name">Nama Lengkap</Label>
            <Input
              id="signup-name"
              value={name}
              autoComplete="name"
              autoFocus
              aria-invalid={Boolean(formErrors.name)}
              aria-describedby={formErrors.name ? 'signup-name-error' : undefined}
              onChange={(event) => {
                setName(event.target.value);
                clearFieldError('name');
              }}
              className="h-11"
              placeholder="Nama lengkap Anda"
            />
            {formErrors.name ? (
              <p id="signup-name-error" className="text-xs text-destructive">
                {formErrors.name}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="signup-email">Email Address</Label>
            <Input
              id="signup-email"
              type="email"
              value={email}
              autoComplete="email"
              aria-invalid={Boolean(formErrors.email)}
              aria-describedby={formErrors.email ? 'signup-email-error' : undefined}
              onChange={(event) => {
                setEmail(event.target.value);
                clearFieldError('email');
              }}
              className="h-11"
              placeholder="nama@universitas.ac.id"
            />
            {formErrors.email ? (
              <p id="signup-email-error" className="text-xs text-destructive">
                {formErrors.email}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="signup-password">Password</Label>
            <div className="relative">
              <Input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                autoComplete="new-password"
                aria-invalid={Boolean(formErrors.password)}
                aria-describedby={
                  formErrors.password
                    ? 'signup-password-error'
                    : 'signup-password-help'
                }
                onChange={(event) => {
                  setPassword(event.target.value);
                  clearFieldError('password');
                }}
                className="h-11 pr-11"
                placeholder="Minimal 12 karakter"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={
                  showPassword ? 'Sembunyikan password' : 'Tampilkan password'
                }
                className="absolute top-1/2 right-1 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            <p
              id={formErrors.password ? 'signup-password-error' : 'signup-password-help'}
              className={`text-xs ${formErrors.password ? 'text-destructive' : 'text-muted-foreground'}`}
            >
              {formErrors.password ?? 'Gunakan minimal 12 karakter.'}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="signup-confirm-password">Konfirmasi Password</Label>
            <div className="relative">
              <Input
                id="signup-confirm-password"
                type={showConfirmation ? 'text' : 'password'}
                value={confirmPassword}
                autoComplete="new-password"
                aria-invalid={Boolean(formErrors.confirmPassword)}
                aria-describedby={
                  formErrors.confirmPassword
                    ? 'signup-confirm-password-error'
                    : undefined
                }
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  clearFieldError('confirmPassword');
                }}
                className="h-11 pr-11"
                placeholder="Ulangi password"
              />
              <button
                type="button"
                onClick={() => setShowConfirmation((visible) => !visible)}
                aria-label={
                  showConfirmation
                    ? 'Sembunyikan konfirmasi password'
                    : 'Tampilkan konfirmasi password'
                }
                className="absolute top-1/2 right-1 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                {showConfirmation ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {formErrors.confirmPassword ? (
              <p
                id="signup-confirm-password-error"
                className="text-xs text-destructive"
              >
                {formErrors.confirmPassword}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            disabled={isSigningUp}
            className="mt-2 h-11 w-full active:translate-y-px"
          >
            {isSigningUp ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Membuat akun...
              </>
            ) : (
              <>
                Buat akun
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </Button>
        </form>

        <p className="mt-7 text-center text-sm text-muted-foreground">
          Sudah memiliki akun?{' '}
          <Link
            to="/login"
            search={{ redirect: undefined, reason: undefined }}
            className="font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            Sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
