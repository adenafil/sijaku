export enum CourseJenis {
  WAJIB = 'WAJIB',
  PILIHAN = 'PILIHAN',
}

export enum ClassType {
  PAGI = 'PAGI',
  SORE = 'SORE',
}

export interface Course {
  id: string;
  prodiId: string;
  kelas: string;
  code: string;
  name: string;
  sks: number;
  jenis: CourseJenis;
  peserta: number;
  classType: ClassType;
  shouldOnTheLab: boolean;
  createdAt: Date;
  updatedAt: Date;
  programStudi?: {
    id: string;
    name: string;
    code: string;
  };
  lecturers?: Array<{
    id: string;
    lecturer: {
      id: string;
      name: string;
      nidn: string;
    };
    lecturerType: string;
  }>;
  preferredRooms?: Array<{
    id: string;
    room: {
      id: string;
      name: string;
      code: string;
    };
    priority: number;
  }>;
}

export interface CreateCourseDto {
  prodiId: string;
  kelas: string;
  code: string;
  name: string;
  sks: number;
  jenis?: CourseJenis;
  peserta: number;
  classType?: ClassType;
  shouldOnTheLab?: boolean;
}

export interface UpdateCourseDto {
  prodiId?: string;
  kelas?: string;
  code?: string;
  name?: string;
  sks?: number;
  jenis?: CourseJenis;
  peserta?: number;
  classType?: ClassType;
  shouldOnTheLab?: boolean;
}

export interface AssignLecturerDto {
  lecturerId: string;
  lecturerType: string;
}

export interface AssignRoomDto {
  roomId: string;
  priority?: number;
}

export interface CourseFilters {
  prodiId?: string;
  code?: string;
  jenis?: CourseJenis;
  classType?: ClassType;
  shouldOnTheLab?: boolean;
}
