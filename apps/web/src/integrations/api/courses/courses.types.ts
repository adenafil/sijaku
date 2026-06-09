export enum CourseJenis {
  WAJIB = 'WAJIB',
  PILIHAN = 'PILIHAN',
}

export type {
  BulkDeleteDto,
  BulkDeleteResult,
} from '../bulk-delete.types';

export enum ClassType {
  PAGI = 'PAGI',
  SORE = 'SORE',
}

// Pagination Types
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface Course {
  id: string;
  audienceSignature: string;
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
  classes: Array<{
    id: string;
    prodiId: string;
    className: string;
    sortOrder: number;
    prodi: {
      id: string;
      name: string;
      code: string;
    };
  }>;
  programStudis: Array<{
    id: string;
    name: string;
    code: string;
  }>;
  lecturers?: Array<{
    id: string
    position: number
    lecturer: {
      id: string
      name: string
      code: string
    }
  }>;
  rooms?: Array<{
    id: string;
    room: {
      id: string;
      name: string;
      code: string;
      capacity?: number;
    };
  }>;
  preferredRooms?: Array<{
    id: string;
    room: {
      id: string;
      name: string;
      code: string;
    };
  }>;
}

export interface CourseClassAudienceInput {
  prodiId: string;
  className: string;
}

// Paginated Course Response
export type PaginatedCourses = PaginatedResponse<Course>;

export interface CreateCourseDto {
  classes: CourseClassAudienceInput[];
  code: string;
  name: string;
  sks: number;
  jenis?: CourseJenis;
  peserta: number;
  classType?: ClassType;
  shouldOnTheLab?: boolean;
}

export interface UpdateCourseDto {
  classes?: CourseClassAudienceInput[];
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

export interface ReplaceCourseLecturersDto {
  lecturerIds: string[];
}

export interface AssignRoomDto {
  roomId: string;
}

export interface CourseFilters {
  page?: number;
  limit?: number;
  search?: string;
  prodiId?: string;
  code?: string;
  jenis?: CourseJenis;
  classType?: ClassType;
  shouldOnTheLab?: boolean;
}
