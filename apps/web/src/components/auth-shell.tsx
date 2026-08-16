import type { ReactNode } from 'react';
import {
  GraduationCap,
  Route,
  ShieldCheck,
  Sparkles,
  TimerReset,
} from 'lucide-react';

interface AuthShellProps {
  children: ReactNode;
}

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
];

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div
        className={`flex items-center justify-center rounded-lg bg-primary ${compact ? 'h-9 w-9' : 'h-10 w-10'}`}
      >
        <GraduationCap
          className={`${compact ? 'h-5 w-5' : 'h-6 w-6'} text-primary-foreground`}
          aria-hidden="true"
        />
      </div>
      <div>
        <span
          className={`${compact ? 'text-base' : 'text-lg'} font-bold tracking-tight text-foreground`}
        >
          SIJAKU
        </span>
        <span
          className={`block text-muted-foreground uppercase ${compact ? 'text-[9px] tracking-wider' : 'text-[10px] tracking-widest'}`}
        >
          Sistem Penjadwalan Kuliah
        </span>
      </div>
    </div>
  );
}

export function AuthShell({ children }: AuthShellProps) {
  return (
    <div className="flex min-h-[100dvh] bg-background">
      <aside className="hidden flex-col border-r border-border bg-muted/30 lg:flex lg:w-[45%] xl:w-[40%]">
        <div className="border-b border-border/50 px-8 py-6">
          <BrandMark />
        </div>

        <div className="flex flex-1 flex-col justify-center px-8 py-12">
          <div className="max-w-md">
            <div className="mb-10">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[11px] font-medium text-primary">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Smart Timetable Workspace
              </div>

              <h1 className="mb-4 text-4xl font-bold leading-tight text-foreground">
                Sistem Informasi
                <br />
                <span className="text-primary">
                  Penjadwalan Akademik Cerdas
                </span>
              </h1>
              <p className="leading-relaxed text-muted-foreground">
                Platform untuk membangun jadwal perkuliahan yang terukur,
                tervalidasi, dan mudah dikendalikan dalam satu konteks
                operasional.
              </p>
            </div>

            <div className="mb-10 grid grid-cols-3 gap-4">
              {features.map((feature) => (
                <div
                  key={feature.label}
                  className="rounded-xl border border-border/50 bg-card p-4 text-center"
                >
                  <feature.icon
                    className="mx-auto mb-2 h-5 w-5 text-primary"
                    aria-hidden="true"
                  />
                  <div className="text-sm font-semibold text-foreground">
                    {feature.value}
                  </div>
                  <div className="mt-1 text-[10px] tracking-wider text-muted-foreground uppercase">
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
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-border/50 px-8 py-6">
          <p className="text-xs text-muted-foreground">
            &copy; 2026 Universitas Internasional Semen Indonesia
          </p>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <div className="border-b border-border/50 px-6 py-4 lg:hidden">
          <BrandMark compact />
        </div>

        <div className="flex flex-1 items-center justify-center p-6 lg:p-12">
          {children}
        </div>

        <div className="border-t border-border/50 px-6 py-4 lg:hidden">
          <p className="text-center text-xs text-muted-foreground">
            &copy; 2026 Universitas Internasional Semen Indonesia
          </p>
        </div>
      </main>
    </div>
  );
}
