export enum DayOfWeek {
  SENIN = 'SENIN',
  SELASA = 'SELASA',
  RABU = 'RABU',
  KAMIS = 'KAMIS',
  JUMAT = 'JUMAT',
  SABTU = 'SABTU',
}

export interface Schedule {
  id: string;
  courseId: string;
  lecturerId: string;
  roomId: string;
  day: DayOfWeek;
  startSlot: number;
  duration: number;
  isOptimized: boolean;
  isManualEdit: boolean;
  optimizationId: string | null;
  createdAt: Date;
  updatedAt: Date;
  course?: {
    id: string;
    code: string;
    name: string;
    sks: number;
    kelas: string;
    programStudi?: {
      id: string;
      name: string;
      code: string;
    };
  };
  lecturer?: {
    id: string;
    name: string;
    code: string;
  };
  room?: {
    id: string;
    code: string;
    name: string;
    type: string;
  };
}

export interface CreateScheduleDto {
  courseId: string;
  lecturerId: string;
  roomId: string;
  day: DayOfWeek;
  startSlot: number;
  duration: number;
  isOptimized?: boolean;
  isManualEdit?: boolean;
  optimizationId?: string;
}

export interface UpdateScheduleDto {
  courseId?: string;
  lecturerId?: string;
  roomId?: string;
  day?: DayOfWeek;
  startSlot?: number;
  duration?: number;
  isOptimized?: boolean;
  isManualEdit?: boolean;
}

export interface ScheduleFilters {
  courseId?: string;
  lecturerId?: string;
  roomId?: string;
  day?: DayOfWeek;
  isOptimized?: boolean;
}

export interface ConflictResult {
  hasConflict: boolean;
  conflicts: Array<{
    type: string;
    message: string;
    scheduleId?: string;
    courseName?: string;
    lecturerName?: string;
    roomName?: string;
  }>;
}
