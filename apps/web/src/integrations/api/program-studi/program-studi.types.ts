export interface ProgramStudi {
  id: string;
  code: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProgramStudiManagementItem extends ProgramStudi {
  usage: {
    lecturerCount: number;
    courseClassCount: number;
  };
}

export interface CreateProgramStudiDto {
  code: string;
  name: string;
}

export interface UpdateProgramStudiDto {
  code?: string;
  name?: string;
}
