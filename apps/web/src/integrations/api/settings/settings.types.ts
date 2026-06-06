export type SemesterType = 'GANJIL' | 'GENAP'

export interface AcademicVersion {
  id: string
  academicYear: string
  semesterType: SemesterType
  isActive: boolean
  semesterLabel: string
  pdfTitle: string
  createdAt: string
  updatedAt: string
}

export interface GeneralSettings {
  activeVersionId: string
  academicYear: string
  semesterType: SemesterType
  semesterLabel: string
  pdfTitle: string
}

export interface CreateAcademicVersionDto {
  academicYear: string
  semesterType: SemesterType
}
