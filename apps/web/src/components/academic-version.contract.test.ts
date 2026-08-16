import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const componentsDir = resolve(import.meta.dirname);
const libDir = resolve(componentsDir, '../lib');

const sidebarSource = readFileSync(
  resolve(componentsDir, 'app-sidebar.tsx'),
  'utf8',
);
const headerSource = readFileSync(
  resolve(componentsDir, 'dashboard-header.tsx'),
  'utf8',
);
const settingsSource = readFileSync(
  resolve(componentsDir, 'settings.tsx'),
  'utf8',
);
const settingsHooksSource = readFileSync(
  resolve(componentsDir, '../integrations/api/settings/settings.hooks.ts'),
  'utf8',
);
const coursesSource = readFileSync(
  resolve(componentsDir, 'courses.tsx'),
  'utf8',
);
const lecturersSource = readFileSync(
  resolve(componentsDir, 'lecturers.tsx'),
  'utf8',
);
const roomsSource = readFileSync(resolve(componentsDir, 'rooms.tsx'), 'utf8');
const optimizationSource = readFileSync(
  resolve(componentsDir, 'optimization.tsx'),
  'utf8',
);
const scheduleSource = readFileSync(
  resolve(componentsDir, 'schedule.tsx'),
  'utf8',
);
const timetableSource = readFileSync(
  resolve(componentsDir, 'timetable.tsx'),
  'utf8',
);
const academicVersionLibSource = readFileSync(
  resolve(libDir, 'academic-version.ts'),
  'utf8',
);

describe('academic version UI contract', () => {
  it('keeps the desktop active-version dropdown visible in the sidebar', () => {
    expect(sidebarSource).toContain('useGeneralSettings');
    expect(sidebarSource).toContain('useAcademicVersions');
    expect(sidebarSource).toContain('useActivateAcademicVersion');
    expect(sidebarSource).toContain('getActiveSemesterLabel');
    expect(sidebarSource).toContain('getActiveSemesterSummary');
    expect(sidebarSource).toContain('Active Version');
    expect(sidebarSource).toContain('Manage versions');
    expect(sidebarSource).toContain('to="/settings"');
    expect(sidebarSource).toContain('DropdownMenuTrigger asChild');
  });

  it('keeps the header switcher mobile-only', () => {
    expect(headerSource).toContain('useAcademicVersions');
    expect(headerSource).toContain('useActivateAcademicVersion');
    expect(headerSource).toContain('<div className="md:hidden">');
    expect(headerSource).toMatch(
      /disabled=\{\s*isLoadingGeneralSettings \|\|\s*isLoadingVersions \|\|\s*isSwitchingVersion\s*\}/,
    );
    expect(headerSource).toContain('Manage versions');
    expect(headerSource).toContain('to="/settings"');
  });

  it('reuses shared semester formatting helpers in settings', () => {
    expect(settingsSource).toContain('formatSemesterLabel');
    expect(settingsSource).toContain('formatAcademicPdfTitle');
    expect(settingsSource).toContain('formatSemesterTypeLabel');
  });

  it('keeps academic version edits on the shared scoped invalidation path', () => {
    expect(settingsHooksSource).toContain(
      'export function useUpdateAcademicVersion()',
    );
    expect(settingsHooksSource).toContain(
      'await invalidateAcademicVersionScopedQueries(queryClient)',
    );
  });
});

describe('academic version empty state contract', () => {
  it('uses shared empty-state copy for master data pages', () => {
    expect(coursesSource).toContain('getVersionEmptyStateCopy');
    expect(lecturersSource).toContain('getVersionEmptyStateCopy');
    expect(roomsSource).toContain('getVersionEmptyStateCopy');
  });

  it('renders semester-aware empty states for optimization and scheduling pages', () => {
    expect(optimizationSource).toContain('Belum ada hasil optimasi untuk');
    expect(scheduleSource).toContain('Belum ada jadwal untuk');
    expect(timetableSource).toContain('Belum ada timetable untuk');
    expect(timetableSource).toContain('Buka optimization');
    expect(timetableSource).toContain('Periksa versi aktif');
  });
});

describe('academic version helper contract', () => {
  it('exposes shared label and PDF-title helpers', () => {
    expect(academicVersionLibSource).toContain(
      'export function formatSemesterLabel',
    );
    expect(academicVersionLibSource).toContain(
      'export function formatAcademicPdfTitle',
    );
    expect(academicVersionLibSource).toContain(
      'return `Semester ${formatSemesterTypeLabel(semesterType)} ${academicYear}`',
    );
  });
});
