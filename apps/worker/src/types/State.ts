/**
 * State definition for University Course Timetabling
 *
 * This represents the complete state of a timetable solution.
 * Users can modify this to match their specific needs.
 */

import type { Room, Lecturer, TimeSlot } from './Domain.js';

/**
 * A single entry in the timetable schedule
 */
export interface ScheduleEntry {
  classId: string;              // Course code
  className: string;            // Course name
  class: string | string[];     // Class section(s)
  prodi: string | string[];     // Study program(s)
  lecturers: string[];          // Lecturer codes
  allowedRooms?: string[];      // Preferred/allowed room codes from admin config
  room: string;                 // Room code
  timeSlot: TimeSlot;          // Scheduled time slot
  sks: number;                  // Credit hours
  needsLab: boolean;           // Requires lab room
  participants: number;         // Number of students
  classType: string;           // "pagi" or "sore"
  prayerTimeAdded: number;     // Minutes added for prayer time
  isOverflowToLab?: boolean;   // Non-lab class using lab room
  usedRoomWhitelistFallback?: boolean; // Assigned outside configured preferred rooms
  hasRoomCapacityOverflow?: boolean;   // Assigned to a room below participant capacity
  initialPlacementMode?: 'strict' | 'fallback_non_whitelist' | 'fallback_capacity_overflow' | 'forced_min_violation';
  initialViolationSummary?: string[];
}

export type OptimizationPlacementIssueType =
  | 'UNSCHEDULED'
  | 'FORCED_PLACEMENT'
  | 'ROOM_FALLBACK'
  | 'SAVE_REJECTED'
  | 'HARD_VIOLATION';

export type OptimizationPlacementIssueSeverity = 'BLOCKER' | 'WARNING';

export type PlacementIssueJsonValue =
  | string
  | number
  | boolean
  | null
  | PlacementIssueJsonValue[]
  | { [key: string]: PlacementIssueJsonValue };

export interface OptimizationPlacementIssueDraft {
  type: OptimizationPlacementIssueType;
  severity: OptimizationPlacementIssueSeverity;
  courseCode: string;
  courseName: string;
  className?: string | null;
  prodi?: string | null;
  classType?: string | null;
  lecturerCodes: string[];
  roomCode?: string | null;
  day?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  reason: string;
  details?: { [key: string]: PlacementIssueJsonValue } | null;
}

/**
 * Complete timetable state
 *
 * This is what the Simulated Annealing algorithm operates on.
 */
export interface TimetableState {
  /**
   * The current schedule - array of scheduled classes
   */
  schedule: ScheduleEntry[];

  /**
   * Available time slots for scheduling
   * Users define these based on their institutional requirements
   */
  availableTimeSlots: TimeSlot[];

  /**
   * Available rooms
   */
  rooms: Room[];

  /**
   * Available lecturers
   */
  lecturers: Lecturer[];

  placementIssues?: OptimizationPlacementIssueDraft[];
}
