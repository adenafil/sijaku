/**
 * Test Fixtures and Mock Data Factories
 * 
 * Provides factory functions to create test data for timetable entities
 */

import type { 
  ScheduleEntry, 
  Room, 
  Lecturer, 
  TimeSlot,
  TimetableState 
} from '../../types/index.js';

// ============================================
// DEFAULT VALUES
// ============================================

export const DEFAULT_TIME_SLOTS: TimeSlot[] = [
  // Monday - Thursday slots
  { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
  { day: 'Monday', startTime: '09:30', endTime: '11:00', period: 2 },
  { day: 'Monday', startTime: '11:00', endTime: '12:30', period: 3 },
  { day: 'Monday', startTime: '13:20', endTime: '14:50', period: 4 },
  { day: 'Monday', startTime: '14:50', endTime: '16:20', period: 5 },
  { day: 'Monday', startTime: '16:20', endTime: '17:50', period: 6 },
  { day: 'Monday', startTime: '18:00', endTime: '19:30', period: 7 },
  
  // Tuesday
  { day: 'Tuesday', startTime: '08:00', endTime: '09:30', period: 1 },
  { day: 'Tuesday', startTime: '09:30', endTime: '11:00', period: 2 },
  { day: 'Tuesday', startTime: '11:00', endTime: '12:30', period: 3 },
  { day: 'Tuesday', startTime: '13:20', endTime: '14:50', period: 4 },
  { day: 'Tuesday', startTime: '14:50', endTime: '16:20', period: 5 },
  { day: 'Tuesday', startTime: '16:20', endTime: '17:50', period: 6 },
  
  // Wednesday
  { day: 'Wednesday', startTime: '08:00', endTime: '09:30', period: 1 },
  { day: 'Wednesday', startTime: '09:30', endTime: '11:00', period: 2 },
  { day: 'Wednesday', startTime: '11:00', endTime: '12:30', period: 3 },
  { day: 'Wednesday', startTime: '13:20', endTime: '14:50', period: 4 },
  { day: 'Wednesday', startTime: '14:50', endTime: '16:20', period: 5 },
  
  // Thursday
  { day: 'Thursday', startTime: '08:00', endTime: '09:30', period: 1 },
  { day: 'Thursday', startTime: '09:30', endTime: '11:00', period: 2 },
  { day: 'Thursday', startTime: '11:00', endTime: '12:30', period: 3 },
  { day: 'Thursday', startTime: '13:20', endTime: '14:50', period: 4 },
  
  // Friday (shorter due to prayer time)
  { day: 'Friday', startTime: '08:00', endTime: '09:30', period: 1 },
  { day: 'Friday', startTime: '09:30', endTime: '11:00', period: 2 },
  { day: 'Friday', startTime: '13:20', endTime: '14:50', period: 3 },
  { day: 'Friday', startTime: '14:50', endTime: '16:20', period: 4 },
  
  // Saturday (Magister Manajemen only)
  { day: 'Saturday', startTime: '08:00', endTime: '09:30', period: 1 },
  { day: 'Saturday', startTime: '09:30', endTime: '11:00', period: 2 },
];

export const DEFAULT_ROOMS: Room[] = [
  { Code: 'R101', Name: 'Room 101', Type: 'Lecture Hall', Capacity: 40 },
  { Code: 'R102', Name: 'Room 102', Type: 'Lecture Hall', Capacity: 40 },
  { Code: 'R201', Name: 'Room 201', Type: 'Lecture Hall', Capacity: 60 },
  { Code: 'LAB1', Name: 'Computer Lab 1', Type: 'Lab Multimedia', Capacity: 30 },
  { Code: 'LAB2', Name: 'Computer Lab 2', Type: 'Lab Multimedia', Capacity: 30 },
  { Code: 'AUD1', Name: 'Auditorium', Type: 'Lecture Hall', Capacity: 120 },
];

export const DEFAULT_LECTURERS: Lecturer[] = [
  { 
    'Prodi Code': 'TI', 
    Code: 'D001', 
    Name: 'Dr. Ahmad', 
    Prefered_Time: '08.00 - 10.00 monday', 
    Research_Day: 'Wednesday', 
    Transit_Time: 10, 
    Max_Daily_Periods: 6, 
    Prefered_Room: 'R101' 
  },
  { 
    'Prodi Code': 'TI', 
    Code: 'D002', 
    Name: 'Prof. Budi', 
    Prefered_Time: '13.00 - 15.00 tuesday', 
    Research_Day: 'Friday', 
    Transit_Time: 15, 
    Max_Daily_Periods: 4, 
    Prefered_Room: 'R102' 
  },
  { 
    'Prodi Code': 'SI', 
    Code: 'D003', 
    Name: 'Dr. Citra', 
    Prefered_Time: '09.00 - 12.00 wednesday', 
    Research_Day: 'Thursday', 
    Transit_Time: 10, 
    Max_Daily_Periods: 6, 
    Prefered_Room: 'R201' 
  },
  { 
    'Prodi Code': 'MM', 
    Code: 'D004', 
    Name: 'Prof. Diana', 
    Prefered_Time: '18.00 - 20.00 saturday', 
    Research_Day: 'Sunday', 
    Transit_Time: 20, 
    Max_Daily_Periods: 3, 
    Prefered_Room: 'AUD1' 
  },
];

// ============================================
// FACTORY FUNCTIONS
// ============================================

/**
 * Create a mock ScheduleEntry with sensible defaults
 */
export function createMockScheduleEntry(overrides: Partial<ScheduleEntry> = {}): ScheduleEntry {
  return {
    classId: 'CS101',
    className: 'Introduction to Programming',
    class: 'A',
    prodi: 'TI',
    lecturers: ['D001'],
    room: 'R101',
    timeSlot: {
      day: 'Monday',
      startTime: '08:00',
      endTime: '09:30',
      period: 1,
    },
    sks: 3,
    needsLab: false,
    participants: 35,
    classType: 'pagi',
    prayerTimeAdded: 0,
    isOverflowToLab: false,
    ...overrides,
  };
}

/**
 * Create a mock Room
 */
export function createMockRoom(overrides: Partial<Room> = {}): Room {
  return {
    Code: 'R101',
    Name: 'Test Room',
    Type: 'Lecture Hall',
    Capacity: 40,
    ...overrides,
  };
}

/**
 * Create a mock Lecturer
 */
export function createMockLecturer(overrides: Partial<Lecturer> = {}): Lecturer {
  return {
    'Prodi Code': 'TI',
    Code: 'D001',
    Name: 'Test Lecturer',
    Prefered_Time: '08.00 - 10.00 monday',
    Research_Day: 'Wednesday',
    Transit_Time: 10,
    Max_Daily_Periods: 6,
    Prefered_Room: 'R101',
    ...overrides,
  };
}

/**
 * Create a mock TimeSlot
 */
export function createMockTimeSlot(overrides: Partial<TimeSlot> = {}): TimeSlot {
  return {
    day: 'Monday',
    startTime: '08:00',
    endTime: '09:30',
    period: 1,
    ...overrides,
  };
}

/**
 * Create a complete TimetableState with options
 */
export interface CreateMockStateOptions {
  scheduleCount?: number;
  rooms?: Room[];
  lecturers?: Lecturer[];
  customEntries?: Partial<ScheduleEntry>[];
}

export function createMockState(options: CreateMockStateOptions = {}): TimetableState {
  const {
    scheduleCount = 0,
    rooms = DEFAULT_ROOMS,
    lecturers = DEFAULT_LECTURERS,
    customEntries = [],
  } = options;

  let schedule: ScheduleEntry[] = [];

  // Generate default entries if scheduleCount > 0
  for (let i = 0; i < scheduleCount; i++) {
    schedule.push(createMockScheduleEntry({
      classId: `CS${101 + i}`,
      className: `Course ${i + 1}`,
    }));
  }

  // Add custom entries
  for (const entry of customEntries) {
    schedule.push(createMockScheduleEntry(entry));
  }

  return {
    schedule,
    availableTimeSlots: DEFAULT_TIME_SLOTS,
    rooms,
    lecturers,
  };
}

// ============================================
// SCENARIO BUILDERS
// ============================================

/**
 * Create a scenario with lecturer conflict
 * D001 teaches two classes at the same time
 */
export function createLecturerConflictScenario(): TimetableState {
  return createMockState({
    customEntries: [
      {
        classId: 'CS101',
        lecturers: ['D001'],
        timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        room: 'R101',
      },
      {
        classId: 'CS102',
        lecturers: ['D001'], // Same lecturer!
        timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }, // Same time!
        room: 'R102', // Different room
      },
    ],
  });
}

/**
 * Create a scenario with room conflict
 * Two classes in the same room at the same time
 */
export function createRoomConflictScenario(): TimetableState {
  return createMockState({
    customEntries: [
      {
        classId: 'CS101',
        lecturers: ['D001'],
        timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        room: 'R101',
      },
      {
        classId: 'CS102',
        lecturers: ['D002'], // Different lecturer
        timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }, // Same time!
        room: 'R101', // Same room!
      },
    ],
  });
}

/**
 * Create a scenario with room capacity violation
 * More participants than room capacity
 */
export function createRoomCapacityScenario(): TimetableState {
  return createMockState({
    rooms: [
      createMockRoom({ Code: 'R101', Capacity: 30 }), // Small room
    ],
    customEntries: [
      {
        classId: 'CS101',
        participants: 50, // More than room capacity!
        room: 'R101',
        timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
      },
    ],
  });
}

/**
 * Create a scenario with Friday prayer time conflict
 * Class scheduled during Friday prayer time (11:40-13:10)
 */
export function createFridayPrayerConflictScenario(): TimetableState {
  return createMockState({
    customEntries: [
      {
        classId: 'CS101',
        timeSlot: { day: 'Friday', startTime: '11:00', endTime: '12:30', period: 3 },
        // 11:00-12:30 overlaps with prayer time 11:40-13:10
      },
    ],
  });
}

/**
 * Create a valid scenario with no conflicts
 */
export function createValidScenario(): TimetableState {
  return createMockState({
    customEntries: [
      {
        classId: 'CS101',
        lecturers: ['D001'],
        timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        room: 'R101',
        participants: 35,
      },
      {
        classId: 'CS102',
        lecturers: ['D002'],
        timeSlot: { day: 'Monday', startTime: '09:30', endTime: '11:00', period: 2 },
        room: 'R102',
        participants: 30,
      },
      {
        classId: 'CS103',
        lecturers: ['D003'],
        timeSlot: { day: 'Tuesday', startTime: '08:00', endTime: '09:30', period: 1 },
        room: 'R201',
        participants: 50,
      },
    ],
  });
}

/**
 * Create a complex scenario with multiple constraints
 */
export function createComplexScenario(): TimetableState {
  return createMockState({
    customEntries: [
      // D001 - Monday morning, max 6 periods
      { classId: 'CS101', lecturers: ['D001'], sks: 3, timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }, room: 'R101' },
      { classId: 'CS102', lecturers: ['D001'], sks: 2, timeSlot: { day: 'Monday', startTime: '09:30', endTime: '11:00', period: 2 }, room: 'R102' },
      { classId: 'CS103', lecturers: ['D001'], sks: 2, timeSlot: { day: 'Monday', startTime: '13:20', endTime: '14:50', period: 4 }, room: 'R101' },
      
      // D002 - Research day is Friday
      { classId: 'CS201', lecturers: ['D002'], timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }, room: 'R201' },
      { classId: 'CS202', lecturers: ['D002'], timeSlot: { day: 'Tuesday', startTime: '08:00', endTime: '09:30', period: 1 }, room: 'R201' },
      
      // Magister Manajemen on Saturday
      { classId: 'MM101', lecturers: ['D004'], prodi: 'MM', timeSlot: { day: 'Saturday', startTime: '08:00', endTime: '09:30', period: 1 }, room: 'AUD1' },
    ],
  });
}
