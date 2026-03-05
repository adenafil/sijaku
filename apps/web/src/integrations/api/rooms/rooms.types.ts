export enum RoomType {
  THEORY = 'THEORY',
  LAB_MULTIMEDIA = 'LAB_MULTIMEDIA',
}

export interface Room {
  id: string;
  code: string;
  name: string;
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
  type?: RoomType;
  capacity: number;
  isActive?: boolean;
}

export interface UpdateRoomDto {
  code?: string;
  name?: string;
  type?: RoomType;
  capacity?: number;
  isActive?: boolean;
}

export interface RoomAvailabilityQuery {
  day?: string;
  startTime?: string;
  endTime?: string;
  courseId?: string;
}
