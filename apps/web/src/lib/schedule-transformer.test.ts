import { describe, expect, it } from 'vitest'
import type { Schedule } from '@/integrations/api/schedules/schedules.types'
import { transformSchedulesToScheduleData } from '@/lib/schedule-transformer'

function createSchedule(overrides: Partial<Schedule['course']> = {}): Schedule {
  return {
    id: 'schedule-1',
    courseId: 'course-1',
    lecturerId: 'lecturer-1',
    roomId: 'room-1',
    day: 'MONDAY' as Schedule['day'],
    startSlot: 1,
    duration: 2,
    isOptimized: true,
    isManualEdit: false,
    optimizationId: 'optimization-1',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    course: {
      id: 'course-1',
      code: 'IF101',
      name: 'Algoritma',
      sks: 3,
      kelas: 'IF-1A',
      peserta: 40,
      classType: 'pagi',
      shouldOnTheLab: false,
      lecturers: [
        {
          lecturer: {
            id: 'lecturer-1',
            code: 'D001',
            name: 'Dosen Test',
          },
        },
      ],
      ...overrides,
    },
    room: {
      id: 'room-1',
      code: 'R-101',
      name: 'Ruang 101',
    },
    timeSlot: {
      period: 1,
      day: 'Senin',
      startTime: '07:30',
      endTime: '10:00',
    },
  }
}

describe('transformSchedulesToScheduleData', () => {
  it('keeps canonical label when course.prodi.name is present', () => {
    const result = transformSchedulesToScheduleData([
      createSchedule({
        prodi: { id: 'p1', name: 'S1 Sistem Informasi', code: 'SI' },
      }),
    ])

    expect(result.schedule[0]?.prodi).toBe('S1 Sistem Informasi')
  })

  it('maps course.programStudi.name to canonical label', () => {
    const result = transformSchedulesToScheduleData([
      createSchedule({
        programStudi: { id: 'p2', name: 'Magister Manajemen', code: 'MM' },
      }),
    ])

    expect(result.schedule[0]?.prodi).toBe('S2 Manajemen')
  })

  it('falls back to the first course.programStudis item', () => {
    const result = transformSchedulesToScheduleData([
      createSchedule({
        programStudis: [
          { id: 'p3', name: 'Informatika', code: 'IF' },
          { id: 'p4', name: 'Sistem Informasi', code: 'SI' },
        ],
      }),
    ])

    expect(result.schedule[0]?.prodi).toBe('S1 Informatika')
  })

  it('falls back to the first courseClasses prodi item', () => {
    const result = transformSchedulesToScheduleData([
      createSchedule({
        courseClasses: [
          { prodi: { name: 'Teknik Logistik', code: 'TL' } },
          { prodi: { name: 'Sistem Informasi', code: 'SI' } },
        ],
      }),
    ])

    expect(result.schedule[0]?.prodi).toBe('S1 Teknik Logistik')
  })

  it('prioritizes course.prodi over later fallback sources', () => {
    const result = transformSchedulesToScheduleData([
      createSchedule({
        prodi: { id: 'p5', name: 'Akuntansi', code: 'AK' },
        programStudi: { id: 'p6', name: 'Informatika', code: 'IF' },
        programStudis: [{ id: 'p7', name: 'Teknik Kimia', code: 'TK' }],
        courseClasses: [{ prodi: { name: 'Teknik Logistik', code: 'TL' } }],
      }),
    ])

    expect(result.schedule[0]?.prodi).toBe('S1 Akuntansi')
  })
})
