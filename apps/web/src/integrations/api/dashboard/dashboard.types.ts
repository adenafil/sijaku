export interface RoomUtilizationItem {
  id: string;
  code: string;
  name: string;
  utilizationPercentage: number;
  scheduledHours: number;
  totalHours: number;
}

export interface DayDistribution {
  day: string;
  sessionsCount: number;
  totalHours: number;
}

export interface ActivityItem {
  id: string;
  type: string;
  description: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface DashboardStats {
  totalCourses: number;
  totalLecturers: number;
  totalRooms: number;
  scheduledSessions: number;
  conflictsCount: number;
  latestFitnessScore?: number;
  semester?: string;
}

export interface RoomUtilization {
  averageUtilization: number;
  rooms: RoomUtilizationItem[];
}

export interface WeeklyDistribution {
  days: DayDistribution[];
}

export interface RecentActivity {
  activities: ActivityItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}

export interface OptimizationProgressPoint {
  iteration: number;
  currentCost: number;
  bestCost: number;
  temperature?: number;
  hardViolations?: number;
  softViolations?: number;
  tabuHits?: number;
  tabuListSize?: number;
  acceptedMoves?: number;
  rejectedMoves?: number;
  totalReheats?: number;
  stagnationCount?: number;
  phase?: string;
  improvement?: number;
}

export interface DashboardOptimizationProgress {
  optimizationId: string | null;
  optimizationName?: string;
  history: OptimizationProgressPoint[];
}

export interface DashboardFilters {
  page?: number;
  limit?: number;
}
