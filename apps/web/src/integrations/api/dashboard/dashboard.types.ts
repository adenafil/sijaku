export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type JsonRecord = Record<string, JsonValue>;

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
  timestamp: Date | string;
  metadata?: JsonRecord;
}

export interface DashboardStats {
  totalCourses: number;
  totalLecturers: number;
  totalRooms: number;
  scheduledSessions: number;
  latestBestCost?: number;
  latestHardViolations?: number;
  latestSoftViolations?: number;
  latestTotalViolations?: number;
  latestOptimizationName?: string;
  latestOptimizationCreatedAt?: Date | string;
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
  unreadCount: number;
  hasMore: boolean;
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
