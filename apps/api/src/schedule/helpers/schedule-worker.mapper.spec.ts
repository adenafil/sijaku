import { NotFoundException } from '@nestjs/common';
import { ClassType, DayOfWeek, RoomLocation, RoomType } from '@sijaku/database';
import {
  buildWorkerCommonState,
  buildWorkerValidationState,
  mapEntriesToWorkerSchedule,
} from './schedule-worker.mapper';
import {
  ScheduleWorkerEntrySource,
  WorkerMappingContext,
} from '../types/schedule-worker.types';

describe('schedule worker mapper', () => {
  const context: WorkerMappingContext = {
    courses: [
      {
        id: 'course-1',
        code: 'MK001',
        name: 'Algoritma',
        sks: 2,
        jenis: 'WAJIB',
        peserta: 30,
        classType: ClassType.PAGI,
        shouldOnTheLab: true,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
        createdBy: null,
        updatedBy: null,
        courseClasses: [
          {
            id: 'course-class-2',
            courseId: 'course-1',
            prodiId: 'prodi-2',
            className: 'SI-2B',
            sortOrder: 2,
            prodi: { id: 'prodi-2', code: 'SI', name: 'Sistem Informasi' },
          },
          {
            id: 'course-class-1',
            courseId: 'course-1',
            prodiId: 'prodi-1',
            className: 'IF-1A',
            sortOrder: 1,
            prodi: { id: 'prodi-1', code: 'IF', name: 'Informatika' },
          },
        ],
        lecturers: [{ lecturer: { code: 'D001' } }],
      },
    ],
    rooms: [
      {
        id: 'room-1',
        code: 'LAB-1',
        name: 'Lab 1',
        location: RoomLocation.A,
        type: RoomType.LAB_MULTIMEDIA,
        capacity: 35,
      },
    ],
    lecturers: [
      {
        id: 'lecturer-1',
        code: 'D001',
        name: 'Dosen 1',
        prodiId: 'prodi-1',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
        createdBy: null,
        updatedBy: null,
        prodi: { code: 'IF' },
        unavailabilities: [
          { day: DayOfWeek.MONDAY, startSlot: 1, endSlot: 2 },
        ],
      },
    ],
  };

  const entry: ScheduleWorkerEntrySource = {
    id: 'schedule-1',
    courseId: 'course-1',
    lecturerId: 'lecturer-1',
    roomId: 'room-1',
    day: DayOfWeek.MONDAY,
    startSlot: 1,
    duration: 2,
    startTime: '07:30',
    endTime: '09:10',
  };

  it('maps course, lecturer, room, day, time slot, SKS, and lab flag', () => {
    expect(mapEntriesToWorkerSchedule([entry], context)).toEqual([
      {
        classId: 'MK001',
        className: 'Algoritma',
        class: ['IF-1A', 'SI-2B'],
        prodi: ['Informatika', 'Sistem Informasi'],
        lecturers: ['D001'],
        room: 'LAB-1',
        timeSlot: {
          day: 'Monday',
          startTime: '07:30',
          endTime: '09:10',
          period: 1,
        },
        sks: 2,
        needsLab: true,
        participants: 30,
        classType: 'pagi',
        prayerTimeAdded: 0,
        isOverflowToLab: false,
      },
    ]);
  });

  it('preserves prayer overlap semantics as the existing boolean worker flag', () => {
    const [mapped] = mapEntriesToWorkerSchedule(
      [
        {
          ...entry,
          startSlot: 6,
          duration: 2,
          startTime: '11:40',
          endTime: '13:20',
        },
      ],
      context,
    );

    expect(mapped.prayerTimeAdded).toBe(1);
  });

  it('throws consistently when related course is missing', () => {
    expect(() =>
      mapEntriesToWorkerSchedule(
        [{ ...entry, courseId: 'missing-course' }],
        context,
      ),
    ).toThrow(NotFoundException);
  });

  it('builds common worker state for rooms and lecturers', () => {
    expect(
      buildWorkerCommonState({
        rooms: context.rooms,
        lecturers: context.lecturers,
      }),
    ).toMatchObject({
      rooms: [
        {
          Code: 'LAB-1',
          Name: 'Lab 1',
          Location: RoomLocation.A,
          Type: RoomType.LAB_MULTIMEDIA,
          Capacity: 35,
        },
      ],
      lecturers: [
        {
          'Prodi Code': 'IF',
          Code: 'D001',
          Name: 'Dosen 1',
          Unavailability: '07.30 - 09.10 monday',
        },
      ],
    });
  });

  it('builds a complete worker validation state', () => {
    const state = buildWorkerValidationState([entry], context);

    expect(state.schedule).toHaveLength(1);
    expect(state.rooms).toHaveLength(1);
    expect(state.lecturers).toHaveLength(1);
    expect(state.availableTimeSlots.length).toBeGreaterThan(0);
  });
});
