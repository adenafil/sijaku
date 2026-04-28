// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { OptimizationStatus } from '@/integrations/api/optimization/optimization.types'
import { ConfigurationPanel } from './optimization-configuration-panel'
import { getStatusConfig } from './optimization-detail.helpers'
import { HistoryPanel } from './optimization-history-panel'
import { ViolationsPanel } from './optimization-violations-panel'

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
})
