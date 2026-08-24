export type InitialSetupPhase = 'UNCLAIMED' | 'IN_PROGRESS' | 'COMPLETED'

export interface SetupProgramStudi {
  code: string
  name: string
}

export interface InitialSetupStatus {
  phase: InitialSetupPhase
  requiresAuthentication: boolean
  templateProgramStudis: SetupProgramStudi[]
}

export interface ClaimInitialAdminDto {
  name: string
  email: string
  password: string
}

export interface ClaimInitialAdminResult {
  user: {
    id: string
    name: string
    email: string
    role: 'admin'
  }
}

export interface CompleteInitialSetupDto {
  academicYear: string
  semesterType: 'GANJIL' | 'GENAP'
  programStudis: SetupProgramStudi[]
}

export interface InitialSetupResult {
  setupCompleted: boolean
  academicYear: string
  semesterType: 'GANJIL' | 'GENAP'
  programStudiCount: number
}
