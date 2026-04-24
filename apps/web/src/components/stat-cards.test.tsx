// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { StatCards } from '@/components/stat-cards'
import type { DashboardStats } from '@/lib/types'

function renderStatCards(overrides: Partial<DashboardStats> = {}) {
  const stats: DashboardStats = {
    totalCourses: 10,
    totalLecturers: 5,
    totalRooms: 3,
    scheduledSessions: 20,
    utilizationRate: 0.5,
    latestBestCost: 13.9585,
    latestHardViolations: 0,
    latestSoftViolations: 183,
    latestTotalViolations: 183,
    latestOptimizationName: 'Optimization 21/4/2026 - 2',
    latestOptimizationCreatedAt: '2026-04-21T03:02:27.000Z',
    ...overrides,
  }

  return render(<StatCards stats={stats} />)
}

afterEach(() => {
  cleanup()
})

describe('StatCards', () => {
  it('renders Best Cost as numeric value instead of percentage', () => {
    renderStatCards()

    expect(screen.getByText('Best Cost')).toBeTruthy()
    expect(screen.getByText('13.9585')).toBeTruthy()
    expect(screen.queryByText('100%')).toBeNull()
  })

  it('renders total violations and soft breakdown when only soft violations exist', () => {
    renderStatCards({
      latestHardViolations: 0,
      latestSoftViolations: 183,
      latestTotalViolations: 183,
    })

    expect(screen.getAllByText('Conflicts').length).toBeGreaterThan(0)
    expect(screen.getByText('183')).toBeTruthy()
    expect(screen.getByText('Hard: 0, Soft: 183')).toBeTruthy()
    expect(screen.queryByText('No conflicts')).toBeNull()
  })

  it('renders no conflicts only when hard and soft violations are both zero', () => {
    renderStatCards({
      latestHardViolations: 0,
      latestSoftViolations: 0,
      latestTotalViolations: 0,
    })

    expect(screen.getByText('0')).toBeTruthy()
    expect(screen.getByText('No conflicts')).toBeTruthy()
  })

  it('renders fallback state when no completed optimization is available', () => {
    renderStatCards({
      latestBestCost: undefined,
      latestHardViolations: undefined,
      latestSoftViolations: undefined,
      latestTotalViolations: undefined,
      latestOptimizationName: undefined,
      latestOptimizationCreatedAt: undefined,
    })

    expect(screen.getAllByText('-').length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText('No completed optimization yet').length).toBeGreaterThanOrEqual(2)
  })
})
