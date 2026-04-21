export type SemesterType = 'GANJIL' | 'GENAP'

export interface GeneralSettings {
  academicYear: string
  semesterType: SemesterType
  semesterLabel: string
  pdfTitle: string
}

export interface UpdateGeneralSettingsDto {
  academicYear: string
  semesterType: SemesterType
}
