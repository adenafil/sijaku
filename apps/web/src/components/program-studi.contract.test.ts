import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const componentsDir = resolve(import.meta.dirname);
const pageSource = readFileSync(
  resolve(componentsDir, 'program-studi.tsx'),
  'utf8',
);
const formSource = readFileSync(
  resolve(componentsDir, 'program-studi/program-studi-form-dialog.tsx'),
  'utf8',
);
const sidebarSource = readFileSync(
  resolve(componentsDir, 'app-sidebar.tsx'),
  'utf8',
);
const commandSource = readFileSync(
  resolve(componentsDir, 'command-palette.tsx'),
  'utf8',
);
const routeSource = readFileSync(
  resolve(componentsDir, '../routes/program-studi.tsx'),
  'utf8',
);

describe('program studi management UI contract', () => {
  it('provides management states and safe row actions', () => {
    expect(pageSource).toContain('useProgramStudiManagement');
    expect(pageSource).toContain('<TableSkeleton');
    expect(pageSource).toContain('Data tidak dapat dimuat');
    expect(pageSource).toContain('Belum ada Program Studi');
    expect(pageSource).toContain('disabled={itemInUse}');
    expect(pageSource).not.toContain('onDeleteItems=');
  });

  it('locks codes that already have dependencies', () => {
    expect(formSource).toContain('const codeLocked = Boolean(');
    expect(formSource).toContain('disabled={isSubmitting || codeLocked}');
    expect(formSource).toContain('programStudiDtoSchema.safeParse(form)');
  });

  it('exposes the route only to administrators', () => {
    expect(routeSource).toContain('requireAdminBeforeLoad');
    expect(sidebarSource).toContain("href: '/program-studi'");
    expect(sidebarSource).toContain('adminOnly: true');
    expect(commandSource).toContain("href: '/program-studi'");
    expect(commandSource).toContain('!item.adminOnly');
  });
});
