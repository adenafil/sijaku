import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const apiDir = resolve(import.meta.dirname)
const dashboardHooks = readFileSync(resolve(apiDir, 'dashboard/dashboard.hooks.ts'), 'utf8')
const roomsHooks = readFileSync(resolve(apiDir, 'rooms/rooms.hooks.ts'), 'utf8')
const coursesHooks = readFileSync(resolve(apiDir, 'courses/courses.hooks.ts'), 'utf8')
const lecturersHooks = readFileSync(resolve(apiDir, 'lecturers/lecturers.hooks.ts'), 'utf8')
const schedulesHooks = readFileSync(resolve(apiDir, 'schedules/schedules.hooks.ts'), 'utf8')
const settingsHooks = readFileSync(resolve(apiDir, 'settings/settings.hooks.ts'), 'utf8')

describe('query invalidation coverage', () => {
  it('invalidates recent activity after marking notifications read', () => {
    expect(dashboardHooks).toContain('DASHBOARD_RECENT_ACTIVITY_QUERY_KEY')
    expect(dashboardHooks).toContain('useQueryClient')
    expect(dashboardHooks).toContain('markRecentActivityRead')
  })

  it('refreshes notification data after master data mutations', () => {
    expect(roomsHooks).toContain('DASHBOARD_RECENT_ACTIVITY_QUERY_KEY')
    expect(coursesHooks).toContain('DASHBOARD_RECENT_ACTIVITY_QUERY_KEY')
    expect(lecturersHooks).toContain('DASHBOARD_RECENT_ACTIVITY_QUERY_KEY')
    expect(lecturersHooks).toContain("ALL_LECTURERS_QUERY_KEY")
  })

  it('refreshes dashboard schedule charts after schedule mutations', () => {
    expect(schedulesHooks).toContain('DASHBOARD_WEEKLY_DISTRIBUTION_QUERY_KEY')
    expect(schedulesHooks).toContain('DASHBOARD_ROOM_UTILIZATION_QUERY_KEY')
  })

  it('invalidates version-scoped data after switching the active academic version', () => {
    expect(settingsHooks).toContain('invalidateAcademicVersionScopedQueries')
    expect(settingsHooks).toContain('courseKeys.all')
    expect(settingsHooks).toContain('lecturerKeys.all')
    expect(settingsHooks).toContain('roomKeys.all')
    expect(settingsHooks).toContain('programStudiKeys.all')
    expect(settingsHooks).toContain('scheduleKeys.all')
    expect(settingsHooks).toContain('optimizationKeys.all')
    expect(settingsHooks).toContain('dashboardKeys.latestOptimizationProgress()')
  })

  it('invalidates version-scoped data after deleting an academic version', () => {
    expect(settingsHooks).toContain('export function useDeleteAcademicVersion()')
    expect(settingsHooks).toContain('deleteAcademicVersion({ data: { id } })')
    expect(settingsHooks).toContain('retry: false')
    expect(settingsHooks).toContain('await invalidateAcademicVersionScopedQueries(queryClient)')
  })

  it('disables automatic retries for destructive course mutations', () => {
    const expectRetryDisabled = (hookName: string) => {
      expect(coursesHooks).toMatch(
        new RegExp(
          `export function ${hookName}\\(\\)[\\s\\S]*?return useMutation\\(\\{[\\s\\S]*?retry: false`,
        ),
      )
    }

    expectRetryDisabled('useDeleteCourse')
    expectRetryDisabled('useBulkDeleteCourse')
    expectRetryDisabled('useRemoveLecturer')
    expectRetryDisabled('useRemoveRoom')
  })
})
