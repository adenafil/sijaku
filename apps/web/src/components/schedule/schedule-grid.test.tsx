import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ScheduleGrid, buildScheduleGridSegments, isBreakDropTargetTime } from '@/components/schedule/schedule-grid'
import type { ScheduleData, ScheduleEntry } from '@/lib/schedule-types'

function createCrossBreakEntry(): ScheduleEntry {
  return {
    classId: 'MAT101',
    className: 'Matematika Diskret',
    class: 'IF-1A',
    prodi: 'S1 Informatika',
    lecturers: ['Dr. Test'],
    room: 'R-101',
    timeSlot: {
      period: 5,
      day: 'Monday',
      startTime: '10:50',
      endTime: '13:20',
    },
    sks: 2,
    needsLab: false,
    participants: 30,
    classType: 'pagi',
    prayerTimeAdded: 50,
    isOverflowToLab: false,
  }
}

function createTwoSlotEntry(): ScheduleEntry {
  return {
    classId: 'TK101',
    className: 'Matematika Teknik Kimia',
    class: 'TK-1A',
    prodi: 'S1 Teknik Kimia',
    lecturers: ['Dr. Test'],
    room: 'R-101',
    timeSlot: {
      period: 1,
      day: 'Monday',
      startTime: '07:30',
      endTime: '09:10',
    },
    sks: 2,
    needsLab: false,
    participants: 25,
    classType: 'pagi',
    prayerTimeAdded: 0,
    isOverflowToLab: false,
  }
}

describe('ScheduleGrid helpers', () => {
  it('marks break start times as invalid drop targets', () => {
    expect(isBreakDropTargetTime('11:40')).toBe(true)
    expect(isBreakDropTargetTime('15:00')).toBe(true)
    expect(isBreakDropTargetTime('18:00')).toBe(true)

    expect(isBreakDropTargetTime('12:30')).toBe(false)
    expect(isBreakDropTargetTime('15:30')).toBe(false)
    expect(isBreakDropTargetTime('18:30')).toBe(false)
  })

  it('splits cross-break entries into non-break segments', () => {
    const segments = buildScheduleGridSegments([createCrossBreakEntry()])

    expect(segments).toHaveLength(2)
    expect(segments.map((segment) => segment.startTime)).toEqual(['10:50', '12:30'])
    expect(segments.map((segment) => segment.endTime)).toEqual(['11:40', '13:20'])
    expect(segments[0]?.isContinuation).toBe(false)
    expect(segments[1]?.isContinuation).toBe(true)
    expect(segments[0]?.segmentIndex).toBe(0)
    expect(segments[1]?.segmentIndex).toBe(1)
    expect(segments[0]?.segmentCount).toBe(2)
    expect(segments[1]?.segmentCount).toBe(2)
  })

  it('keeps continuation slots droppable for multi-slot cards', () => {
    const entry = createTwoSlotEntry()
    const data: ScheduleData = {
      fitness: 0,
      hardViolations: 0,
      softViolations: 0,
      iterations: 0,
      schedule: [entry],
    }

    const markup = renderToStaticMarkup(
      <ScheduleGrid data={data} onDataChange={() => {}} />,
    )

    expect(markup).toContain('data-droppable-id="R-101|08:20"')
    expect(markup).toContain('data-segment-continuation="true"')
  })

  it('vertically centers time and room labels in the header row', () => {
    const data: ScheduleData = {
      fitness: 0,
      hardViolations: 0,
      softViolations: 0,
      iterations: 0,
      schedule: [createTwoSlotEntry()],
    }

    const markup = renderToStaticMarkup(
      <ScheduleGrid data={data} onDataChange={() => {}} />,
    )

    expect(markup).toContain('sticky left-0 z-40 flex items-center bg-card')
    expect(markup).toContain('border-l flex items-center justify-center text-center font-medium')
  })

  it('renders quick-edit CTA when mobile direct-edit assist is enabled', () => {
    const data: ScheduleData = {
      fitness: 0,
      hardViolations: 0,
      softViolations: 0,
      iterations: 0,
      schedule: [createTwoSlotEntry()],
    }

    const markup = renderToStaticMarkup(
      <ScheduleGrid
        data={data}
        onDataChange={() => {}}
        interactionMode="direct-edit"
        enableMobileDirectEditAssist
      />,
    )

    expect(markup).toContain('aria-label="Quick edit"')
  })
})
