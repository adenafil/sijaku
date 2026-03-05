export interface ProgramStudi {
  id: string;
  code: string;
  name: string;
  totalStudents: number;
  faculty: string | null;
  degree: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateProgramStudiDto {
  code: string;
  name: string;
  totalStudents?: number;
  faculty?: string;
  degree?: string;
  isActive?: boolean;
}

export interface UpdateProgramStudiDto {
  code?: string;
  name?: string;
  totalStudents?: number;
  faculty?: string;
  degree?: string;
  isActive?: boolean;
}
