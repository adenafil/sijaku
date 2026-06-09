import type {
  ConstraintCheckResult,
  Lecturer,
  Room,
  ScheduleEntry,
  TimetableState,
  TimeSlot,
} from '@sijaku/worker';
import { ClassType, CourseJenis, DayOfWeek, RoomLocation, RoomType } from '@sijaku/database';

export type WorkerScheduleEntry = ScheduleEntry;
export type WorkerRoom = Room;
export type WorkerLecturer = Lecturer;
export type WorkerTimeSlot = TimeSlot;
export type WorkerValidationState = TimetableState;
export type WorkerConstraintResult = ConstraintCheckResult;

export type ScheduleWorkerEntrySource = {
  id: string;
  courseId: string;
  lecturerId: string;
  roomId: string;
  day: DayOfWeek;
  startSlot: number;
  duration: number;
  startTime?: string | null;
  endTime?: string | null;
};

export type WorkerCoursePayload = {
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
  createdBy: string | null;
  updatedBy: string | null;
  courseClasses: Array<{
    className: string;
    sortOrder: number;
    prodiId: string;
    prodi: { name: string; code: string };
  }>;
  lecturers: Array<{ lecturer: { code: string } }>;
};

export type WorkerRoomPayload = {
  id: string;
  code: string;
  name: string;
  location: RoomLocation;
  type: RoomType;
  capacity: number;
};

export type WorkerLecturerPayload = {
  id: string;
  code: string;
  name: string;
  prodiId: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
  prodi: { code: string } | null;
  unavailabilities: Array<{
    day: DayOfWeek;
    startSlot: number;
    endSlot: number;
  }>;
};

export type WorkerMappingContext = {
  courses: WorkerCoursePayload[];
  rooms: WorkerRoomPayload[];
  lecturers: WorkerLecturerPayload[];
};
