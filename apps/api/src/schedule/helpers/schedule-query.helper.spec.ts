import { DayOfWeek } from '@sijaku/database';
import {
  buildScheduleOrderBy,
  buildScheduleWhere,
  mapScheduleResponse,
} from './schedule-query.helper';

describe('schedule query helper', () => {
  it('builds filters from supported schedule filter fields', () => {
    expect(
      buildScheduleWhere({
        courseId: 'course-1',
        lecturerId: 'lecturer-1',
        roomId: 'room-1',
        day: DayOfWeek.MONDAY,
        optimizationId: 'opt-1',
        isOptimized: false,
      }),
    ).toEqual({
      courseId: 'course-1',
      lecturerId: 'lecturer-1',
      roomId: 'room-1',
      day: DayOfWeek.MONDAY,
      optimizationId: 'opt-1',
      isOptimized: false,
    });
  });

  it('keeps schedule order stable by day and start slot', () => {
    expect(buildScheduleOrderBy()).toEqual([
      { day: 'asc' },
      { startSlot: 'asc' },
    ]);
  });

  it('maps a schedule response with stored time values', () => {
    const mapped = mapScheduleResponse({
      id: 'schedule-1',
      courseId: 'course-1',
      courseCode: null,
      lecturerId: 'lecturer-1',
      lecturerCode: null,
      roomId: 'room-1',
      roomCode: null,
      day: DayOfWeek.MONDAY,
      startSlot: 1,
      duration: 2,
      startTime: '07:30',
      endTime: '09:10',
      isOptimized: true,
      isManualEdit: false,
      optimizationId: null,
      conflictInfo: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
      createdBy: null,
      updatedBy: null,
      course: {
        id: 'course-1',
        prodiId: 'prodi-1',
        kelas: 'IF-1A',
        code: 'MK001',
        name: 'Algoritma',
        sks: 2,
        jenis: 'WAJIB',
        peserta: 30,
        classType: 'PAGI',
        shouldOnTheLab: false,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
        createdBy: null,
        updatedBy: null,
        prodi: {
          id: 'prodi-1',
          code: 'IF',
          name: 'Informatika',
          createdAt: new Date('2026-01-01T00:00:00Z'),
          updatedAt: new Date('2026-01-01T00:00:00Z'),
          createdBy: null,
          updatedBy: null,
        },
        lecturers: [],
      },
      lecturer: { id: 'lecturer-1', code: 'D001', name: 'Dosen 1' },
      room: { id: 'room-1', code: 'R1', name: 'Room 1', capacity: 40 },
      optimization: null,
    });

    expect(mapped.timeSlot).toEqual({
      period: 1,
      day: 'Senin',
      startTime: '07:30',
      endTime: '09:10',
    });
  });
});
