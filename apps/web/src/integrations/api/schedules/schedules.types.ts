export enum DayOfWeek {
  MONDAY = 'MONDAY',
  TUESDAY = 'TUESDAY',
  WEDNESDAY = 'WEDNESDAY',
  THURSDAY = 'THURSDAY',
  FRIDAY = 'FRIDAY',
  SATURDAY = 'SATURDAY',
  SUNDAY = 'SUNDAY',
}

export type ScheduleConflictInfo = Record<string, string | number | boolean | null>;

export interface Schedule {
  id: string;
  courseId: string;
  courseCode?: string;  // Original code from Excel (e.g., "GS13RG02")
  lecturerId: string;
  lecturerCode?: string;  // Original code from Excel (e.g., "NGT")
  roomId: string;
  roomCode?: string;  // Original code from Excel (e.g., "G4-R3")
  day: DayOfWeek;
  startSlot: number;
  duration: number;
  startTime?: string;
  endTime?: string;
  isOptimized: boolean;
  isManualEdit: boolean;
  optimizationId: string | null;
  conflictInfo?: ScheduleConflictInfo;
  createdAt: Date;
  updatedAt: Date;
  course?: {
    id: string;
    code: string;
    name: string;
    sks: number;
    kelas: string;
    jenis?: string;
    peserta?: number;
    classType?: string;
    shouldOnTheLab?: boolean;
    programStudi?: {
      id: string;
      name: string;
      code: string;
    };
    programStudis?: Array<{
      id: string;
      name: string;
      code: string;
    }>;
    prodi?: {
      id: string;
      name: string;
      code: string;
    };
    courseClasses?: Array<{
      prodi?: {
        id?: string;
        name?: string;
        code?: string;
      };
    }>;
    lecturers?: Array<{
      position?: number;
      lecturer: {
        id: string;
        code: string;
        name: string;
      };
    }>;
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
    type?: string;
    capacity?: number;
  };
  optimization?: {
    id: string;
    name: string;
    status: string;
  };
  timeSlot?: {
    period: number;
    day: string;
    startTime: string;
    endTime: string;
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
  optimizationId?: string;
}

export interface WorkerViolation {
  type: 'hard' | 'soft';
  constraintName: string;
  description: string;
  count?: number;
}

export interface WorkerValidationDiff {
  hardViolationDelta: number;
  softViolationDelta: number;
  scoreDelta: number;
  addedHardViolations: WorkerViolation[];
  addedSoftViolations: WorkerViolation[];
  removedHardViolations: WorkerViolation[];
  removedSoftViolations: WorkerViolation[];
}

export interface ValidateScheduleChangeData {
  courseId?: string;
  lecturerId?: string;
  roomId?: string;
  day?: DayOfWeek;
  startSlot?: number;
  duration?: number;
  repairIssueId?: string;
}

export interface ValidateScheduleChange {
  action: 'create' | 'update' | 'delete';
  scheduleId?: string;
  data?: ValidateScheduleChangeData;
}

export interface ValidateWithWorkerDto {
  optimizationId: string;
  changes: ValidateScheduleChange[];
  resolvedPlacementIssueIds?: string[];
}

export interface BulkSaveWithWorkerResult {
  message: string;
  validation: WorkerConstraintValidationResult;
  schedules: Schedule[];
}

export interface WorkerConstraintValidationResult {
  canSave: boolean;
  baselineSummary?: {
    hardViolationCount: number;
    softViolationCount: number;
    score: number;
  };
  summary: {
    hardViolationCount: number;
    softViolationCount: number;
    score: number;
  };
  diff?: WorkerValidationDiff;
  isValid: boolean;
  hardViolations: WorkerViolation[];
  softViolations: WorkerViolation[];
  score: number;
  scores: Record<string, number>;
}
