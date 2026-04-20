export interface Lecturer {
  id: string;
  code: string;
  name: string;
  prodiId: string;
  nidn?: string | null;
  transitTime: number;
  maxDailyPeriods: number;
  preferredRoom: string | null;
  createdAt: Date;
  updatedAt: Date;
  prodi?: {
    id: string;
    name: string;
    code: string;
  };
  courses?: Array<{
    id: string;
    course: {
      id: string;
      code: string;
      name: string;
    };
    lecturerType: string;
  }>;
  researchDays?: Array<{
    id: string;
    day: string;
  }>;
  preferredTimes?: Array<{
    id: string;
    day: string;
    startSlot: number;
    endSlot: number;
    priority: number;
  }>;
}

export type {
  BulkDeleteDto,
  BulkDeleteResult,
} from '../bulk-delete.types';

export interface CreateLecturerDto {
  code: string;
  name: string;
  prodiId: string;
  transitTime?: number;
  maxDailyPeriods?: number;
  preferredRoom?: string;
}

export interface UpdateLecturerDto {
  code?: string;
  name?: string;
  prodiId?: string;
  transitTime?: number;
  maxDailyPeriods?: number;
  preferredRoom?: string;
}

export interface AddResearchDayDto {
  day: string;
}

export interface AddPreferredTimeDto {
  day: string;
  startSlot: number;
  endSlot: number;
  priority?: number;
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

export type PaginatedLecturers = PaginatedResponse<Lecturer>;

export interface LecturerFilters {
  page?: number;
  limit?: number;
  search?: string;
  prodiId?: string;
}
