import type { GeneralSettings, SemesterType } from '@/integrations/api/settings'

export function formatSemesterTypeLabel(semesterType: SemesterType) {
  return semesterType === 'GANJIL' ? 'Ganjil' : 'Genap'
}

export function formatSemesterLabel(
  academicYear: string,
  semesterType: SemesterType,
) {
  return `Semester ${formatSemesterTypeLabel(semesterType)} ${academicYear}`
}

export function formatAcademicPdfTitle(
  academicYear: string,
  semesterType: SemesterType,
) {
  return `Jadwal Perkuliahan TA ${academicYear.replace('/', '-')} ${formatSemesterTypeLabel(semesterType)}`
}

export function getActiveSemesterLabel(generalSettings?: GeneralSettings) {
  if (!generalSettings) return 'Semester Aktif'
  return generalSettings.semesterLabel
}

export function getActiveSemesterSummary(generalSettings?: GeneralSettings) {
  if (!generalSettings) return 'Versi akademik aktif belum dimuat.'
  return `${generalSettings.academicYear} - ${formatSemesterTypeLabel(generalSettings.semesterType)}`
}

export function getVersionEmptyStateCopy(
  resourceLabel: string,
  generalSettings?: GeneralSettings,
) {
  const semesterLabel = getActiveSemesterLabel(generalSettings)

  return {
    title: `Belum ada ${resourceLabel} untuk ${semesterLabel}`,
    description:
      'Buat versi tetap aktif lalu isi data semester ini melalui import Excel atau input manual agar tidak tercampur dengan semester lain.',
  }
}
