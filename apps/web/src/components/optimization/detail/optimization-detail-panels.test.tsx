// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import type React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { OptimizationStatus } from '@/integrations/api/optimization/optimization.types'
import { ConfigurationPanel } from './optimization-configuration-panel'
import { getStatusConfig } from './optimization-detail.helpers'
import { OptimizationDetailHeader } from './optimization-detail-header'
import { HistoryPanel } from './optimization-history-panel'
import { ViolationsPanel } from './optimization-violations-panel'

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
  }: {
    children: React.ReactNode
    to: string
  }) => <a href={to}>{children}</a>,
}))

afterEach(() => {
  cleanup()
})

describe('optimization detail helpers and panels', () => {
  it('builds status config for completed optimizations', () => {
    expect(getStatusConfig(OptimizationStatus.COMPLETED)).toMatchObject({
      bgColor: 'bg-emerald-500/10',
      textColor: 'text-emerald-600 dark:text-emerald-400',
    })
  })

  it('hides empty configuration cleanly', () => {
    render(<ConfigurationPanel />)

    expect(screen.getByText('No configuration data available')).toBeTruthy()
  })

  it('renders empty history state', () => {
    render(<HistoryPanel history={[]} />)

    expect(screen.getByText('No history data available')).toBeTruthy()
  })

  it('renders violations panel with missing current validation', () => {
    render(
      <ViolationsPanel
        violations={{ hard: [], soft: [] }}
        onRefreshCurrentState={async () => {}}
        isRefreshing={false}
        currentValidation={null}
        checkedAt={null}
      />,
    )

    expect(screen.getByText(/Historical snapshot: 0 hard/)).toBeTruthy()
  })

  it('shows stop and monitor actions for running optimization detail header', () => {
    render(
      <OptimizationDetailHeader
        id="opt-1"
        name="Running Job"
        status={OptimizationStatus.RUNNING}
        createdAt="2026-01-01T00:00:00.000Z"
        isCancelling={false}
        onCancel={() => {}}
      />,
    )

    expect(screen.getByText('Stop')).toBeTruthy()
    expect(screen.getByText('Monitor')).toBeTruthy()
  })

  it('hides stop action for completed and cancelled optimization detail headers', () => {
    const { rerender } = render(
      <OptimizationDetailHeader
        id="opt-1"
        name="Completed Job"
        status={OptimizationStatus.COMPLETED}
        createdAt="2026-01-01T00:00:00.000Z"
        isCancelling={false}
        onCancel={() => {}}
      />,
    )

    expect(screen.queryByText('Stop')).toBeNull()
    expect(screen.queryByText('Monitor')).toBeNull()

    rerender(
      <OptimizationDetailHeader
        id="opt-1"
        name="Cancelled Job"
        status={OptimizationStatus.CANCELLED}
        createdAt="2026-01-01T00:00:00.000Z"
        isCancelling={false}
        onCancel={() => {}}
      />,
    )

    expect(screen.queryByText('Stop')).toBeNull()
    expect(screen.queryByText('Monitor')).toBeNull()
  })
})
