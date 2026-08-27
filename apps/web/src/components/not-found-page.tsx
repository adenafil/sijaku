import { Link } from '@tanstack/react-router';
import { CalendarX2, GraduationCap, House } from 'lucide-react';

import { Button } from '@/components/ui/button';

const timetableCells = [
  'muted',
  'primary',
  'empty',
  'muted',
  'empty',
  'muted',
  'primary',
  'empty',
  'muted',
  'empty',
  'muted',
  'empty',
] as const;

export function NotFoundPage() {
  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-background text-foreground">
      <header className="flex items-center border-b border-border/70 px-5 py-4 sm:px-8 lg:px-12">
        <Link
          to="/"
          className="inline-flex items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
          aria-label="SIJAKU, kembali ke beranda"
        >
          <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <GraduationCap className="size-6" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-lg font-bold tracking-tight">
              SIJAKU
            </span>
            <span className="block text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
              Sistem Penjadwalan Kuliah
            </span>
          </span>
        </Link>
      </header>

      <main className="mx-auto grid w-full max-w-[1400px] flex-1 items-center gap-12 px-5 py-10 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:px-12 lg:py-14">
        <section className="relative max-w-xl">
          <div
            className="pointer-events-none absolute -top-16 -left-6 text-[11rem] leading-none font-black tracking-[-0.09em] text-primary/[0.045] select-none lg:hidden"
            aria-hidden="true"
          >
            404
          </div>

          <div className="relative">
            <p className="mb-5 text-xs font-semibold tracking-[0.18em] text-primary uppercase">
              Kesalahan 404
            </p>
            <h1 className="max-w-lg text-4xl leading-[1.05] font-bold tracking-[-0.035em] text-balance sm:text-5xl lg:text-6xl">
              Halaman tidak ditemukan.
            </h1>
            <p className="mt-6 max-w-md text-base leading-7 text-muted-foreground sm:text-lg">
              Alamat yang Anda tuju mungkin salah, telah dipindahkan, atau sudah
              tidak tersedia.
            </p>

            <div className="mt-8 flex items-center gap-4">
              <Button asChild size="lg" className="active:translate-y-px">
                <Link to="/">
                  <House aria-hidden="true" />
                  Kembali ke beranda
                </Link>
              </Button>
            </div>

            <p className="mt-8 border-l-2 border-primary/30 pl-4 text-sm leading-6 text-muted-foreground">
              Periksa kembali alamat halaman, atau kembali ke beranda untuk
              melanjutkan pekerjaan Anda.
            </p>
          </div>
        </section>

        <section
          className="relative hidden min-h-[440px] overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_24px_70px_-40px_var(--primary)] lg:block"
          aria-hidden="true"
        >
          <div className="absolute inset-x-0 top-0 flex h-14 items-center justify-between border-b border-border/70 px-6">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <CalendarX2 className="size-4 text-primary" />
              Ruang jadwal tidak tersedia
            </div>
            <div className="flex gap-1.5">
              <span className="size-2 rounded-full bg-border" />
              <span className="size-2 rounded-full bg-border" />
              <span className="size-2 rounded-full bg-primary/50" />
            </div>
          </div>

          <div className="absolute inset-x-6 top-20 grid grid-cols-4 gap-3">
            {timetableCells.map((cell, index) => (
              <div
                key={index}
                className={`h-14 rounded-lg border ${
                  cell === 'primary'
                    ? 'border-primary/25 bg-primary/12'
                    : cell === 'muted'
                      ? 'border-border/70 bg-muted/60'
                      : 'border-dashed border-border/60 bg-background/40'
                }`}
              />
            ))}
          </div>

          <div className="absolute inset-x-0 bottom-5 text-center">
            <span className="block text-[10rem] leading-none font-black tracking-[-0.09em] text-primary/90">
              404
            </span>
            <span className="text-xs font-medium tracking-[0.22em] text-muted-foreground uppercase">
              Tidak ada jadwal di alamat ini
            </span>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70 px-5 py-4 text-xs text-muted-foreground sm:px-8 lg:px-12">
        &copy; 2026 Universitas Internasional Semen Indonesia
      </footer>
    </div>
  );
}
