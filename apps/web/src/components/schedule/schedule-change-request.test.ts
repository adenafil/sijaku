import { describe, expect, it, vi } from 'vitest'
import { validateAndApplyScheduleChange } from '@/components/schedule/schedule-change-request'
import type { ScheduleData, ScheduleEntry } from '@/lib/schedule-types'

function createEntry(overrides: Partial<ScheduleEntry> = {}): ScheduleEntry {
  return {
    classId: 'EM13WM53',
    className: 'Pengolahan dan Pengelolaan Material Limbah',
    class: 'MR-7-SIG',
    prodi: 'S1 Manajemen Rekayasa',
    lecturers: ['HDP'],
    room: 'B3-R2',
    timeSlot: {
      period: 4,
      day: 'Monday',
      startTime: '10:00',
      endTime: '13:20',
    },
    sks: 3,
    needsLab: false,
    participants: 30,
    classType: 'pagi',
    prayerTimeAdded: 50,
    isOverflowToLab: false,
    _meta: {
      scheduleId: 'schedule-1',
      courseId: 'course-1',
      lecturerId: 'lecturer-1',
      roomId: 'room-1',
      optimizationId: 'opt-1',
    },
    ...overrides,
  }
}

function createSchedule(schedule: ScheduleEntry[]): ScheduleData {
  return {
    fitness: 0,
    hardViolations: 0,
    softViolations: 0,
    iterations: 0,
    schedule,
  }
}

describe('validateAndApplyScheduleChange', () => {
  it('rejects changes that introduce hard violations without applying them', async () => {
    const baseEntry = createEntry()
    const proposedEntry = createEntry({ room: 'B3-R3' })
    const applyScheduleState = vi.fn()
    const resetDraftValidationState = vi.fn()

    const result = await validateAndApplyScheduleChange({
      baseScheduleState: createSchedule([baseEntry]),
      proposedScheduleState: createSchedule([proposedEntry]),
      effectiveOptimizationId: 'opt-1',
      roomCodeToIdMap: new Map([
        ['B3-R2', 'room-1'],
        ['B3-R3', 'room-3'],
      ]),
      validateScheduleChangeRequest: vi.fn().mockResolvedValue({
        canSave: false,
        summary: { hardViolationCount: 1, softViolationCount: 0, score: 0 },
        diff: {
          hardViolationDelta: 1,
          softViolationDelta: 0,
          scoreDelta: 0,
          addedHardViolations: [
            {
              type: 'hard',
              constraintName: 'LecturerConflict',
              description: 'Conflict',
            },
          ],
          addedSoftViolations: [],
          removedHardViolations: [],
          removedSoftViolations: [],
        },
        isValid: false,
        hardViolations: [],
        softViolations: [],
        score: 0,
        scores: {},
      }),
      applyScheduleState,
      resetDraftValidationState,
    })

    expect(result).toEqual({
      ok: false,
      error: 'Perubahan ini menimbulkan hard constraint violation. Pilih slot lain lalu coba lagi.',
    })
    expect(applyScheduleState).not.toHaveBeenCalled()
    expect(resetDraftValidationState).not.toHaveBeenCalled()
  })

  it('applies changes and returns a warning when only soft violations increase', async () => {
    const baseEntry = createEntry()
    const proposedEntry = createEntry({ room: 'B3-R3' })
    const applyScheduleState = vi.fn()
    const resetDraftValidationState = vi.fn()
    const proposedSchedule = createSchedule([proposedEntry])

    const result = await validateAndApplyScheduleChange({
      baseScheduleState: createSchedule([baseEntry]),
      proposedScheduleState: proposedSchedule,
      effectiveOptimizationId: 'opt-1',
      roomCodeToIdMap: new Map([
        ['B3-R2', 'room-1'],
        ['B3-R3', 'room-3'],
      ]),
      validateScheduleChangeRequest: vi.fn().mockResolvedValue({
        canSave: true,
        summary: { hardViolationCount: 0, softViolationCount: 2, score: 0 },
        diff: {
          hardViolationDelta: 0,
          softViolationDelta: 2,
          scoreDelta: 0,
          addedHardViolations: [],
          addedSoftViolations: [
            {
              type: 'soft',
              constraintName: 'RoomPreference',
              description: 'Soft 1',
            },
            {
              type: 'soft',
              constraintName: 'RoomPreference',
              description: 'Soft 2',
            },
          ],
          removedHardViolations: [],
          removedSoftViolations: [],
        },
        isValid: true,
        hardViolations: [],
        softViolations: [],
        score: 0,
        scores: {},
      }),
      applyScheduleState,
      resetDraftValidationState,
    })

    expect(result).toEqual({
      ok: true,
      warning: 'Perubahan diterapkan dengan 2 soft constraint violation baru.',
    })
    expect(applyScheduleState).toHaveBeenCalledWith(proposedSchedule)
    expect(resetDraftValidationState).toHaveBeenCalledOnce()
  })
})
