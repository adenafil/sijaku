import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const source = readFileSync(
  fileURLToPath(new URL('./timetable-share-dialog.tsx', import.meta.url)),
  'utf8',
);

describe('TimetableShareDialog interaction contract', () => {
  it('separates active links from revoked history and exposes the planned actions', () => {
    expect(source).toContain('Link aktif');
    expect(source).toContain('Riwayat dicabut');
    expect(source).toContain('Salin link');
    expect(source).toContain('Lihat QR');
    expect(source).toContain('Perbarui PDF');
    expect(source).toContain('Cabut');
    expect(source).toContain('Hapus permanen');
  });

  it('uses responsive QR and destructive confirmation dialogs with loading feedback', () => {
    expect(source).toContain('max-w-[calc(100%-2rem)]');
    expect(source).toContain('sm:max-w-lg');
    expect(source).toContain('Download QR');
    expect(source).toContain('Salin link timetable publik');
    expect(source).toContain('truncate font-mono');
    expect(source).toContain('<AlertDialog');
    expect(source).toContain('Memperbarui PDF…');
    expect(source).toContain('animate-spin');
  });

  it('constrains the share modal content on narrow viewports', () => {
    expect(source).toContain(
      'min-w-0 max-h-[calc(100dvh-2rem)] w-full overflow-x-hidden',
    );
    expect(source).toContain('className="min-w-0 max-w-full space-y-3');
    expect(source).toContain(
      'block min-w-0 max-w-full overflow-x-auto rounded-md',
    );
    expect(source).toContain('className="w-full justify-start sm:w-auto"');
    expect(source).toContain('DialogHeader className="min-w-0 pr-8"');
  });

  it('keeps legacy active shares maintainable when their URL is unavailable', () => {
    expect(source).toContain('URL dan QR tidak tersedia');
    expect(source).toContain('Link lama ini tetap valid');
    expect(source).toContain('diperbarui. Cabut link');
  });

  it('offers the A3 class summary as a public share basis', () => {
    expect(source).toContain('value="summary"');
    expect(source).toContain('Ringkasan seluruh kelas');
    expect(source).toContain('Ringkasan Kelas');
    expect(source).toContain('PDF A3 landscape');
  });

  it('explains that lecturer shares display lecturer codes', () => {
    expect(source).toContain('Kode dosen');
    expect(source).toContain('ditampilkan pada setiap kartu PDF publik');
    expect(source).not.toContain('disembunyikan dari kartu PDF publik');
  });
});
