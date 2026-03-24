/**
 * Data Mapper - API Response to Worker Types
 *
 * WARNING: Worker types use CapitalCase field names (Code, Name, Capacity)
 * API uses lowercase field names (code, name, capacity)
 *
 * Also handles language conversion (ID <-> EN)
 */

import { convertDayToEnglish } from './day-converter.js';

// ============================================================================
// Worker Types (copied from worker package to avoid import issues)
// ============================================================================

export interface WorkerScheduleEntry {
  classId: string;
  className: string;
  class: string | string[];
  prodi: string;
  lecturers: string[];
  room: string;
  timeSlot: TimeSlot;
  sks: number;
  needsLab: boolean;
  participants: number;
  classType: string;
  prayerTimeAdded: number;
  isOverflowToLab?: boolean;
}

export interface WorkerRoom {
  Code: string;
  Name: string;
  Type: string;
  Capacity: number;
}

export interface WorkerLecturer {
  "Prodi Code": string;
  Code: string;
  Name: string;
  Prefered_Time: string;
  Research_Day: string;
  Transit_Time: number;
  Max_Daily_Periods: number;
  Prefered_Room: string;
}

export interface TimeSlot {
  day: string;
  startTime: string;
  endTime: string;
  period: number;
}

// ============================================================================
// API Response Types (from GET /schedules/:id)
// ============================================================================

export interface ApiScheduleEntry {
  id: string;
  courseId: string;
  lecturerId: string;
  roomId: string;
  day: string; // "MONDAY", "SENIN", etc.
  startSlot: number;
  duration: number;
  startTime: string;
  endTime: string;
  isOptimized: boolean;
  isManualEdit: boolean;
  optimizationId: string | null;
  timeSlot: {
    period: number;
    day: string; // "Senin" (Indonesian)
    startTime: string;
    endTime: string;
  };
  course: {
    id: string;
    code: string;
    name: string;
    sks: number;
    kelas: string;
    peserta: number;
    shouldOnTheLab: boolean;
    classType: string;
    prodi: {
      id: string;
      name: string;
      code: string;
    };
    lecturers: Array<{
      lecturerType: string;
      lecturer: {
        id: string;
        code: string;
        name: string;
      };
    }>;
  };
  lecturer: {
    id: string;
    code: string;
    name: string;
  };
  room: {
    id: string;
    code: string;
    name: string;
    capacity: number;
    type?: string;
  };
}

export interface ApiRoom {
  id: string;
  code: string;
  name: string;
  capacity: number;
  type: string;
}

export interface ApiLecturer {
  id: string;
  code: string;
  name: string;
  prodiId?: string;
  prodi?: {
    code: string;
  };
  // Additional fields if available
  preferredTime?: string;
  researchDay?: string;
  researchDays?: Array<{ day: string }>;
  preferredTimes?: Array<{
    day: string;
    startSlot: number;
    endSlot: number;
  }>;
  transitTime?: number;
  maxDailyPeriods?: number;
  preferredRoom?: string;
}

// ============================================================================
// Mapping Functions
// ============================================================================

/**
 * Map API Schedule Entry to Worker ScheduleEntry format
 */
export function mapApiToWorkerScheduleEntry(
  apiEntry: ApiScheduleEntry
): WorkerScheduleEntry {
  // Extract lecturer codes from course.lecturers array
  // Fallback to single lecturer if course lecturers not available
  const lecturers: string[] =
    apiEntry.course.lecturers?.length > 0
      ? apiEntry.course.lecturers.map((l) => l.lecturer.code)
      : [apiEntry.lecturer.code];

  // Calculate prayer time overlap (dzuhur: 11:40-12:30)
  const prayerTimeAdded = calculatePrayerTimeOverlap(
    apiEntry.timeSlot.startTime,
    apiEntry.timeSlot.endTime
  );

  // Map timeSlot with English day name
  const timeSlot: TimeSlot = {
    period: apiEntry.timeSlot.period,
    day: convertDayToEnglish(apiEntry.timeSlot.day),
    startTime: apiEntry.timeSlot.startTime,
    endTime: apiEntry.timeSlot.endTime,
  };

  return {
    classId: apiEntry.course.code,
    className: apiEntry.course.name,
    class: apiEntry.course.kelas,
    prodi: apiEntry.course.prodi.name,
    lecturers,
    room: apiEntry.room.code,
    timeSlot,
    sks: apiEntry.course.sks,
    needsLab: apiEntry.course.shouldOnTheLab,
    participants: apiEntry.course.peserta,
    classType: normalizeClassType(apiEntry.course.classType),
    prayerTimeAdded,
    isOverflowToLab: false, // Default to false
  };
}

/**
 * Map API Room to Worker Room format
 * WARNING: Worker uses CapitalCase (Code, Name, Capacity)
 */
export function mapApiToWorkerRoom(apiRoom: ApiRoom): WorkerRoom {
  return {
    Code: apiRoom.code,
    Name: apiRoom.name,
    Type: apiRoom.type || 'Theory',
    Capacity: apiRoom.capacity,
  };
}

/**
 * Map API Lecturer to Worker Lecturer format
 * WARNING: Worker uses CapitalCase and special field names
 */
export function mapApiToWorkerLecturer(apiLecturer: ApiLecturer): WorkerLecturer {
  const preferredTime =
    apiLecturer.preferredTime ||
    buildPreferredTimeFromRanges(apiLecturer.preferredTimes || []);
  const researchDay =
    apiLecturer.researchDay ||
    buildResearchDayFromList(apiLecturer.researchDays || []);

  return {
    'Prodi Code': apiLecturer.prodi?.code || '',
    Code: apiLecturer.code,
    Name: apiLecturer.name,
    Prefered_Time: preferredTime,
    Research_Day: researchDay,
    Transit_Time: apiLecturer.transitTime ?? 10, // Default 10 minutes
    Max_Daily_Periods: apiLecturer.maxDailyPeriods ?? 6, // Default 6 periods
    Prefered_Room: apiLecturer.preferredRoom || '',
  };
}

function buildResearchDayFromList(researchDays: Array<{ day: string }>): string {
  if (researchDays.length === 0) return '';

  const day = researchDays[0]?.day;
  if (!day) return '';

  return dayEnumToEnglish(day);
}

function buildPreferredTimeFromRanges(
  preferredTimes: Array<{ day: string; startSlot: number; endSlot: number }>
): string {
  if (preferredTimes.length === 0) return '';

  return preferredTimes
    .map((pt) => {
      const start = slotStartToDotTime(pt.startSlot);
      const end = slotEndToDotTime(pt.endSlot);
      const day = dayEnumToEnglish(pt.day).toLowerCase();
      return `${start} - ${end} ${day}`;
    })
    .join(', ');
}

function dayEnumToEnglish(day: string): string {
  const normalized = day.trim().toUpperCase();
  const map: Record<string, string> = {
    MONDAY: 'Monday',
    TUESDAY: 'Tuesday',
    WEDNESDAY: 'Wednesday',
    THURSDAY: 'Thursday',
    FRIDAY: 'Friday',
    SATURDAY: 'Saturday',
    SUNDAY: 'Sunday',
  };

  return map[normalized] || day;
}

function slotStartToDotTime(slot: number): string {
  const baseMinutes = 7 * 60 + 30; // 07:30
  const totalMinutes = baseMinutes + (slot - 1) * 50;
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  return `${String(hour).padStart(2, '0')}.${String(minute).padStart(2, '0')}`;
}

function slotEndToDotTime(slot: number): string {
  const baseMinutes = 7 * 60 + 30; // 07:30
  const totalMinutes = baseMinutes + slot * 50;
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  return `${String(hour).padStart(2, '0')}.${String(minute).padStart(2, '0')}`;
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Calculate prayer time overlap
 * Returns 1 if overlap exists, 0 otherwise
 */
function calculatePrayerTimeOverlap(
  startTime: string,
  endTime: string
): number {
  const prayerStart = '11:40';
  const prayerEnd = '12:30';

  // Check if class time overlaps with prayer time
  const hasOverlap = startTime < prayerEnd && endTime > prayerStart;
  return hasOverlap ? 1 : 0;
}

/**
 * Normalize class type to 'pagi' | 'sore'
 */
function normalizeClassType(classType: string): 'pagi' | 'sore' {
  const normalized = classType?.toLowerCase().trim();
  if (normalized === 'sore' || normalized === 'evening') {
    return 'sore';
  }
  return 'pagi';
}

/**
 * Generate time slots for TimetableState
 * Based on the standard UISI schedule
 */
export function generateTimeSlots(): TimeSlot[] {
  const slots: TimeSlot[] = [];
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  // UISI time slots (50 minutes each)
  const startTimes = [
    '07:30', // Slot 1
    '08:20', // Slot 2
    '09:10', // Slot 3
    '10:00', // Slot 4
    '10:50', // Slot 5
    '11:40', // Slot 6
    '12:30', // Slot 7
    '13:20', // Slot 8
    '14:10', // Slot 9
    '15:00', // Slot 10
    '15:30', // Slot 11
    '16:20', // Slot 12
    '17:10', // Slot 13
    '18:00', // Slot 14
    '18:30', // Slot 15
    '19:20', // Slot 16
    '20:10', // Slot 17
  ];

  for (const day of days) {
    for (let i = 0; i < startTimes.length; i++) {
      const start = startTimes[i];
      const [hours, minutes] = start.split(':').map(Number);
      const endMinutes = minutes + 50;
      const endHours = hours + Math.floor(endMinutes / 60);
      const end = `${String(endHours).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`;

      slots.push({
        day,
        startTime: start,
        endTime: end,
        period: i + 1,
      });
    }
  }

  return slots;
}

/**
 * Validate mapped data for common issues
 */
export function validateMappedEntry(
  entry: WorkerScheduleEntry
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!entry.classId) errors.push('Missing classId');
  if (!entry.className) errors.push('Missing className');
  if (!entry.class) errors.push('Missing class');
  if (!entry.prodi) errors.push('Missing prodi');
  if (!entry.lecturers || entry.lecturers.length === 0) {
    errors.push('Missing lecturers');
  }
  if (!entry.room) errors.push('Missing room');
  if (!entry.timeSlot?.day) errors.push('Missing timeSlot.day');
  if (!entry.timeSlot?.startTime) errors.push('Missing timeSlot.startTime');
  if (!entry.timeSlot?.endTime) errors.push('Missing timeSlot.endTime');
  if (entry.sks <= 0) errors.push('Invalid sks');
  if (entry.participants < 0) errors.push('Invalid participants');

  // Check day format (should be English)
  const validDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  if (!validDays.includes(entry.timeSlot.day)) {
    errors.push(`Invalid day format: "${entry.timeSlot.day}" (expected English day name)`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
