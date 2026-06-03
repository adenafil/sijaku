export enum RoomType {
  THEORY = 'THEORY',
  LAB_MULTIMEDIA = 'LAB_MULTIMEDIA',
}

export enum RoomLocation {
  A = 'A',
  B = 'B',
}

export type {
  BulkDeleteDto,
  BulkDeleteResult,
} from '../bulk-delete.types';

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

export interface Room {
  id: string;
  code: string;
  name: string;
  location: RoomLocation;
  type: RoomType;
  capacity: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  preferredBy?: Array<{
    id: string;
    lecturer: {
      id: string;
      name: string;
      code: string;
    };
  }>;
  schedules?: Array<{
    id: string;
    day: string;
    startTime: string;
    endTime: string;
    course: {
      id: string;
      code: string;
      name: string;
    };
  }>;
}

export interface CreateRoomDto {
  code: string;
  name: string;
  location: RoomLocation;
  type?: RoomType;
  capacity: number;
  isActive?: boolean;
}

export interface UpdateRoomDto {
  code?: string;
  name?: string;
  location?: RoomLocation;
  type?: RoomType;
  capacity?: number;
  isActive?: boolean;
}

export interface RoomFilters {
  page?: number;
  limit?: number;
  search?: string;
  type?: RoomType;
  isActive?: boolean;
}

// Paginated Room Response
export type PaginatedRooms = PaginatedResponse<Room>;

export interface RoomAvailabilityQuery {
  day?: string;
  startTime?: string;
  endTime?: string;
  courseId?: string;
  minCapacity?: number;
}
