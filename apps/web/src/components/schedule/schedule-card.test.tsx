// @vitest-environment jsdom

import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ScheduleCard } from '@/components/schedule/schedule-card'
import type { ScheduleEntry } from '@/lib/schedule-types'

function createEntry(): ScheduleEntry {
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
  }
}

describe('ScheduleCard', () => {
  it('renders full mode with title and actions', () => {
    const entry = createEntry()
    const markup = renderToStaticMarkup(
      <ScheduleCard entry={entry} onEdit={() => {}} onDelete={() => {}} />
    )

    expect(markup).toContain('Pengolahan dan Pengelolaan Material Limbah')
    expect(markup).toContain('Actions')
    expect(markup).toContain('10:00-13:20')
  })

  it('renders continuation mode compactly without repeating long title', () => {
    const entry = createEntry()
    const markup = renderToStaticMarkup(
      <ScheduleCard
        entry={entry}
        onEdit={() => {}}
        onDelete={() => {}}
        displayMode="continuation"
        displayTimeRange={{ startTime: '12:30', endTime: '13:20' }}
      />
    )

    expect(markup).toContain('Lanjutan setelah istirahat')
    expect(markup).toContain('12:30-13:20')
    expect(markup).not.toContain('Pengolahan dan Pengelolaan Material Limbah')
    expect(markup).not.toContain('Actions')
  })

  it('hides menu actions in direct-edit mode and opens edit on double click', () => {
    const entry = createEntry()
    const onEdit = vi.fn()
    const onDelete = vi.fn()

    render(
      <ScheduleCard
        entry={entry}
        onEdit={onEdit}
        onDelete={onDelete}
        interactionMode="direct-edit"
      />,
    )

    expect(screen.queryByText('Actions')).toBeNull()
    fireEvent.doubleClick(screen.getByText('Pengolahan dan Pengelolaan Material Limbah'))
    expect(onEdit).toHaveBeenCalledWith(entry)
    expect(onDelete).not.toHaveBeenCalled()
  })
})
