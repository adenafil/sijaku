// @vitest-environment jsdom

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ScheduleSimpleToolbar } from './schedule-simple-toolbar'

describe('ScheduleSimpleToolbar responsive layout', () => {
  it('uses full-width filters on mobile and fixed widths from the sm breakpoint', () => {
    render(
      <ScheduleSimpleToolbar
        baselineValidationResult={null}
        draftChangesCount={0}
        draftStatusClass=""
        draftStatusLabel="No Pending Changes"
        hasPendingChanges={false}
        isFullscreen={false}
        nextFindPositionLabel={null}
        onBasisChange={() => undefined}
        onFindNext={() => undefined}
        onSelectedValueChange={() => undefined}
        onToggleFullscreen={() => undefined}
        onViewModeChange={() => undefined}
        orderedFindMatchesCount={0}
        pageTitle="View Schedules Based on Room"
        selectedValue="B2-R1"
        selectionOptions={['B2-R1']}
        viewBasis="room"
        viewDescription="Viewing schedule for room B2-R1"
        viewMode="list"
      />,
    )

    expect(screen.getAllByRole('combobox')[0]?.classList.contains('w-full')).toBe(true)
    expect(screen.getAllByRole('combobox')[0]?.classList.contains('sm:w-[220px]')).toBe(true)
    expect(screen.getAllByRole('combobox')[1]?.classList.contains('w-full')).toBe(true)
    expect(screen.getAllByRole('combobox')[1]?.classList.contains('sm:w-[200px]')).toBe(true)
    expect(screen.getByRole('tablist').parentElement?.classList.contains('shrink-0')).toBe(true)
  })
})
