import type { CourseFilters } from './courses/courses.types';
import type { OptimizationFilters } from './optimization/optimization.types';
import type { ScheduleFilters } from './schedules/schedules.types';

/**
 * Stable query key factories used by hooks and mutation invalidation.
 * Keep all keys array-based and hierarchical so broad invalidation can target
 * a domain while detail invalidation can target a single entity.
 */
export const optimizationKeys = {
  all: ['optimization'] as const,
  list: (filters?: OptimizationFilters) =>
    [...optimizationKeys.all, 'list', filters] as const,
  detail: (id: string) => [...optimizationKeys.all, id] as const,
  progress: (id: string) => [...optimizationKeys.all, 'progress', id] as const,
  queue: () => [...optimizationKeys.all, 'queue'] as const,
  activeJobs: () => [...optimizationKeys.all, 'active-jobs'] as const,
  shares: (id: string) =>
    [...optimizationKeys.all, id, 'timetable-shares'] as const,
};

export const scheduleKeys = {
  all: ['schedules'] as const,
  list: (filters?: ScheduleFilters) => [...scheduleKeys.all, filters] as const,
  detail: (id: string) => [...scheduleKeys.all, id] as const,
};

export const courseKeys = {
  all: ['courses'] as const,
  list: (filters?: CourseFilters) => [...courseKeys.all, filters] as const,
  detail: (id: string) => [...courseKeys.all, id] as const,
  byCode: (code: string, kelas?: string) =>
    [...courseKeys.all, 'code', code, kelas] as const,
};

export const lecturerKeys = {
  all: ['lecturers'] as const,
  detail: (id: string) => [...lecturerKeys.all, id] as const,
};

export const roomKeys = {
  all: ['rooms'] as const,
  detail: (id: string) => [...roomKeys.all, id] as const,
};

export const programStudiKeys = {
  all: ['program-studi'] as const,
  management: () => [...programStudiKeys.all, 'management'] as const,
  detail: (id: string) => [...programStudiKeys.all, id] as const,
};

export const dashboardKeys = {
  all: ['dashboard'] as const,
  recentActivity: (page?: number, limit?: number) =>
    page === undefined || limit === undefined
      ? ([...dashboardKeys.all, 'recent-activity'] as const)
      : ([...dashboardKeys.all, 'recent-activity', page, limit] as const),
  stats: () => [...dashboardKeys.all, 'stats'] as const,
  roomUtilization: () => [...dashboardKeys.all, 'room-utilization'] as const,
  weeklyDistribution: () =>
    [...dashboardKeys.all, 'weekly-distribution'] as const,
  latestOptimizationProgress: () =>
    [...dashboardKeys.all, 'optimization-progress'] as const,
};
