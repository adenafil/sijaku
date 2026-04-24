// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ScheduleCard } from '@/components/schedule/schedule-card'
import type { ScheduleEntry } from '@/lib/schedule-types'

afterEach(() => {
  cleanup()
})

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

  it('uses canonical prodi color for DB prodi name without S1 prefix', () => {
    const entry = { ...createEntry(), prodi: 'Informatika' }
    const markup = renderToStaticMarkup(
      <ScheduleCard entry={entry} onEdit={() => {}} onDelete={() => {}} />
    )

    expect(markup).toContain('bg-violet-500/10')
    expect(markup).toContain('border-l-violet-500')
  })

  it.each([
    ['Sistem Informasi', 'bg-cyan-500/10', 'border-l-cyan-500'],
    ['Teknik Logistik', 'bg-rose-500/10', 'border-l-rose-500'],
    ['Desain Komunikasi Visual', 'bg-pink-500/10', 'border-l-pink-500'],
  ])('uses canonical prodi color for DB prodi name %s', (prodi, bgClass, borderClass) => {
    const entry = { ...createEntry(), prodi }
    const markup = renderToStaticMarkup(
      <ScheduleCard entry={entry} onEdit={() => {}} onDelete={() => {}} />
    )

    expect(markup).toContain(bgClass)
    expect(markup).toContain(borderClass)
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

  it('shows mobile quick-edit CTA in direct-edit assist mode and opens edit on tap', () => {
    const entry = createEntry()
    const onEdit = vi.fn()

    render(
      <ScheduleCard
        entry={entry}
        onEdit={onEdit}
        onDelete={() => {}}
        interactionMode="direct-edit"
        enableMobileDirectEditAssist
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Quick edit' }))
    expect(onEdit).toHaveBeenCalledWith(entry)
  })

  it('opens edit on touch double tap in direct-edit assist mode', () => {
    const entry = createEntry()
    const onEdit = vi.fn()

    render(
      <ScheduleCard
        entry={entry}
        onEdit={onEdit}
        onDelete={() => {}}
        interactionMode="direct-edit"
        enableMobileDirectEditAssist
      />,
    )

    const title = screen.getAllByText('Pengolahan dan Pengelolaan Material Limbah')[0]
    fireEvent.touchEnd(title)
    expect(onEdit).not.toHaveBeenCalled()

    fireEvent.touchEnd(title)
    expect(onEdit).toHaveBeenCalledWith(entry)
  })
})
