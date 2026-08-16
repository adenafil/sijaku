import { useEffect, useRef, useState } from 'react';
import { Link, useSearch } from '@tanstack/react-router';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { AuthShell } from '@/components/auth-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/use-auth';
import { usePublicRegistrationStatus } from '@/integrations/api/settings/settings.hooks';
import {
  clearLogoutRedirectIntent,
  getSignInErrorMessage,
} from '@/lib/auth-state';

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const { signIn, isSigningIn } = useAuth();
  const registrationStatus = usePublicRegistrationStatus();
  const search = useSearch({ from: '/login' });
  const hasShownExpiredToast = useRef(false);

  useEffect(() => {
    clearLogoutRedirectIntent();
  }, []);

  useEffect(() => {
    if (search.reason !== 'expired' || hasShownExpiredToast.current) {
      return;
    }

    hasShownExpiredToast.current = true;
    toast.error('Session expired, silakan login lagi.');
  }, [search.reason]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    try {
      await signIn({ email, password, rememberMe: true });
      toast.success('Login berhasil!');
      window.location.replace(search.redirect || '/dashboard');
    } catch (caughtError) {
      setError(getSignInErrorMessage(caughtError));
    }
  };

  const clearError = () => {
    if (error) {
      setError('');
    }
  };

  const registrationEnabled =
    registrationStatus.data?.publicRegistrationEnabled === true;

  return (
    <AuthShell>
      <div className="w-full max-w-sm">
        <div className="mb-8">
          <h2 className="mb-2 text-2xl font-bold text-foreground">Sign In</h2>
          <p className="text-sm text-muted-foreground">
            Masuk ke dashboard untuk memantau optimization, constraint check,
            dan perubahan jadwal terbaru.
          </p>
        </div>

        {error && (
          <div
            id="login-error"
            role="alert"
            aria-live="polite"
            className="mb-6 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm font-medium">
              Email Address
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="nama@universitas.ac.id"
              autoComplete="email"
              autoFocus
              required
              value={email}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'login-error' : undefined}
              onChange={(event) => {
                setEmail(event.target.value);
                clearError();
              }}
              className="h-11 border-input bg-background focus-visible:ring-primary"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-sm font-medium">
              Password
            </Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
                value={password}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'login-error' : undefined}
                onChange={(event) => {
                  setPassword(event.target.value);
                  clearError();
                }}
                className="h-11 border-input bg-background pr-11 focus-visible:ring-primary"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={
                  showPassword ? 'Sembunyikan password' : 'Tampilkan password'
                }
                className="absolute top-1/2 right-1 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            disabled={isSigningIn}
            className="h-11 w-full active:translate-y-px"
          >
            {isSigningIn ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Memproses...
              </>
            ) : (
              <>
                Sign In
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </form>

        {registrationEnabled ? (
          <p className="mt-8 text-center text-sm text-muted-foreground">
            Belum memiliki akun?{' '}
            <Link
              to="/signup"
              className="font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              Buat akun
            </Link>
          </p>
        ) : (
          <p className="mt-8 text-center text-xs text-muted-foreground">
            Akun dikelola oleh administrator SIJAKU. Hubungi admin jika Anda
            belum memiliki akses.
          </p>
        )}
      </div>
    </AuthShell>
  );
}
