import { useEffect, useRef, useState } from 'react'
import {
  Eye,
  EyeOff,
  GraduationCap,
  ArrowRight,
  Loader2,
  ShieldCheck,
  TimerReset,
  Route,
  Sparkles,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/hooks/use-auth'
import { toast } from 'sonner'
import { useSearch } from '@tanstack/react-router'
import {
  clearLogoutRedirectIntent,
  getSignInErrorMessage,
} from '@/lib/auth-state'

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
   
  const { signIn, isSigningIn } = useAuth()
  const search = useSearch({ from: '/login' })
  const hasShownExpiredToast = useRef(false)

  useEffect(() => {
    clearLogoutRedirectIntent()
  }, [])

  useEffect(() => {
    if (search.reason !== 'expired' || hasShownExpiredToast.current) {
      return
    }

    hasShownExpiredToast.current = true
    toast.error('Session expired, silakan login lagi.')
  }, [search.reason])

  const features = [
    {
      icon: ShieldCheck,
      label: 'Constraint Guard',
      value: 'Core',
    },
    {
      icon: TimerReset,
      label: 'Live Monitoring',
      value: 'Real-time',
    },
    {
      icon: Route,
      label: 'Manual Edit',
      value: 'Flexible',
    },
  ]

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    
    try {
      await signIn({ email, password, rememberMe: true })
      toast.success('Login berhasil!')

      const redirectTo = search.redirect || '/dashboard'
      window.location.replace(redirectTo)
    } catch (err) {
      setError(getSignInErrorMessage(err))
    }
  }

  const clearError = () => {
    if (error) {
      setError('')
    }
  }

  return (
    <div className="flex min-h-screen bg-background">
      <div className="hidden lg:flex lg:w-[45%] xl:w-[40%] flex-col bg-muted/30 border-r border-border">
        <div className="px-8 py-6 border-b border-border/50">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
              <GraduationCap className="h-6 w-6 text-primary-foreground" />
            </div>
            <div>
              <span className="text-lg font-bold text-foreground tracking-tight">SIJAKU</span>
              <span className="block text-[10px] text-muted-foreground uppercase tracking-widest">
                Sistem Penjadwalan Kuliah
              </span>
            </div>
          </div>
        </div>

        <div className="flex-1 px-8 py-12 flex flex-col justify-center">
          <div className="max-w-md">
            <div className="mb-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[11px] font-medium text-primary mb-4">
                <Sparkles className="h-3 w-3" />
                Smart Timetable Workspace
              </div>

              <h1 className="text-4xl font-bold text-foreground mb-4 leading-tight">
                Sistem Informasi
                <br />
                <span className="text-primary">Penjadwalan Akademik Cerdas</span>
              </h1>
              <p className="text-muted-foreground leading-relaxed">
                Platform untuk membangun jadwal perkuliahan yang terukur, tervalidasi, dan mudah dikendalikan.
                Workflow login, dashboard, optimization, dan edit jadwal kini selaras dalam satu konteks operasional.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4 mb-10">
              {features.map((feature) => (
                <div
                  key={feature.label}
                  className="text-center p-4 rounded-xl bg-card border border-border/50"
                >
                  <feature.icon className="w-5 h-5 text-primary mx-auto mb-2" />
                  <div className="text-sm font-semibold text-foreground">{feature.value}</div>
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wider mt-1">
                    {feature.label}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              {[
                'Worker-based constraint validation before final save',
                'Optimization progress and violations data shown live',
                'Manual drag-and-drop adjustment with guarded workflow',
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-3 text-sm text-muted-foreground"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-8 py-6 border-t border-border/50">
          <p className="text-xs text-muted-foreground">
            &copy; 2026 Universitas Internasional Semen Indonesia
          </p>
        </div>
      </div>

      <div className="flex-1 flex flex-col">
        <div className="lg:hidden px-6 py-4 border-b border-border/50">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <GraduationCap className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <span className="text-base font-bold text-foreground">SIJAKU</span>
              <span className="block text-[9px] text-muted-foreground uppercase tracking-wider">
                Sistem Penjadwalan Kuliah
              </span>
            </div>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
          <div className="w-full max-w-sm">
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-foreground mb-2">
                Sign In
              </h2>
              <p className="text-sm text-muted-foreground">
                Masuk ke dashboard untuk memantau optimization, constraint check, dan perubahan jadwal terbaru.
              </p>
            </div>

            {error && (
              <div
                id="login-error"
                role="alert"
                aria-live="polite"
                className="mb-6 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm flex items-center gap-2"
              >
                <div className="w-1.5 h-1.5 rounded-full bg-destructive" />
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
                  placeholder="admin@uisi.ac.id"
                  autoFocus
                  required
                  value={email}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'login-error' : undefined}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    clearError()
                  }}
                  className="h-11 bg-background border-input focus-visible:ring-primary"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="text-sm font-medium">
                    Password
                  </Label>
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    required
                    value={password}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'login-error' : undefined}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      clearError()
                    }}
                    className="h-11 bg-background border-input pr-10 focus-visible:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button 
                type="submit" 
                disabled={isSigningIn}
                className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                {isSigningIn ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Memproses...
                  </>
                ) : (
                  <>
                    Sign In
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            </form>

            <div className="relative my-8">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-background px-4 text-xs text-muted-foreground uppercase tracking-wider">
                  Demo Access
                </span>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-muted/50 border border-border/50">
              <p className="text-xs text-muted-foreground text-center">
                <span className="font-medium text-foreground">Demo:</span>{' '}
                admin@uisi.ac.id / admin123
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-border/50 lg:hidden">
          <p className="text-xs text-muted-foreground text-center">
            &copy; 2026 Universitas Internasional Semen Indonesia
          </p>
        </div>
      </div>
    </div>
  )
}
