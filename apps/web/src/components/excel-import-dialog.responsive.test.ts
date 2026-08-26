import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(
  resolve(import.meta.dirname, 'excel-import-dialog.tsx'),
  'utf8',
);

describe('ExcelImportDialog responsive layout contract', () => {
  it('uses a bounded shell with one scrollable body', () => {
    expect(source).toContain(
      'flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl',
    );
    expect(source).toContain(
      'min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6',
    );
    expect(source).not.toContain('<ScrollArea');
  });

  it('keeps the header and actions visible on short viewports', () => {
    expect(source).toContain(
      'shrink-0 border-b px-4 py-5 pr-12 text-left sm:px-6',
    );
    expect(source).toContain(
      'shrink-0 border-t bg-background/95 px-4 py-3 backdrop-blur',
    );
    expect(source).toContain('min-h-11 w-full sm:min-h-9 sm:w-auto');
  });

  it('uses mobile-first content grids and spacing', () => {
    expect(source).toContain('space-y-4 sm:space-y-6');
    expect(source).toContain('grid gap-3 text-sm sm:grid-cols-2');
    expect(source).toContain('grid gap-3 sm:grid-cols-2');
    expect(source).not.toContain('grid grid-cols-2');
    expect(source).toContain('p-5 text-center');
    expect(source).toContain('sm:p-8');
  });

  it('contains long filenames and wide preview data', () => {
    expect(source).toContain('break-all font-medium text-foreground');
    expect(source).toContain('overflow-x-auto overscroll-x-contain');
    expect(source).toContain('aria-labelledby="import-preview-heading"');
  });
});
