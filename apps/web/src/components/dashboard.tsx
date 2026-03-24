import { DashboardHeader } from '@/components/dashboard-header'
import { StatCards } from '@/components/stat-cards'
import { FitnessChart } from '@/components/fitness-chart'
import { RoomUtilizationChart } from '@/components/room-utilization-chart'
import { WeeklyDistributionChart } from '@/components/weekly-distribution-chart'
import { RecentActivity } from '@/components/recent-activity'
import { Card, CardContent } from '@/components/ui/card'
import {
  useDashboardStats,
  useRecentActivity,
  useRoomUtilization,
  useWeeklyDistribution,
} from '@/integrations/api/dashboard/dashboard.hooks'
import { useOptimizationHistory } from '@/integrations/api/monitor/monitor.hooks'

export default function DashboardPage() {
  const { data: statsData } = useDashboardStats()
  const { data: roomData } = useRoomUtilization()
  const { data: weeklyData } = useWeeklyDistribution()
  const { data: optimizationHistory } = useOptimizationHistory()
  const { data: recentActivityData } = useRecentActivity(1, 10)

  const statCardsData = {
    totalCourses: statsData?.totalCourses ?? 0,
    totalLecturers: statsData?.totalLecturers ?? 0,
    totalRooms: statsData?.totalRooms ?? 0,
    scheduledSessions: statsData?.scheduledSessions ?? 0,
    conflictCount: statsData?.conflictsCount ?? 0,
    utilizationRate: (roomData?.averageUtilization ?? 0) / 100,
    lastOptimizationFitness: (statsData?.latestFitnessScore ?? 0) / 100,
  }

  const roomChartData =
    roomData?.rooms
      ?.map((room) => ({
        name: room.code,
        utilization: room.utilizationPercentage,
        capacity: room.totalHours,
      }))
      .sort((a, b) => b.utilization - a.utilization) ?? []

  const weeklyChartData =
    weeklyData?.days?.map((day) => ({
      day: day.day,
      sessions: day.sessionsCount,
      hours: day.totalHours,
    })) ?? []

  const fitnessChartData =
    optimizationHistory?.runs && optimizationHistory.runs.length > 0
      ? optimizationHistory.runs
          .slice()
          .reverse()
          .map((run, index, arr) => {
            const currentCost = Number(run.fitnessScore ?? 0)
            const bestCost = Math.min(
              ...arr.slice(0, index + 1).map((item) => Number(item.fitnessScore ?? 0)),
            )

            return {
              iteration: (index + 1) * 1000,
              currentCost,
              bestCost,
            }
          })
      : []

  const recentActivities =
    recentActivityData?.activities?.map((activity) => {
      const rawType = activity.type?.toLowerCase() ?? ''

      let type: 'schedule' | 'optimization' | 'conflict' | 'add' | 'update' | 'error' =
        'update'

      if (rawType.includes('optimization')) {
        type = 'optimization'
      } else if (rawType.includes('conflict')) {
        type = 'conflict'
      } else if (rawType.includes('schedule')) {
        type = 'schedule'
      } else if (rawType.includes('created') || rawType.includes('import')) {
        type = 'add'
      } else if (rawType.includes('deleted') || rawType.includes('updated') || rawType.includes('export')) {
        type = 'update'
      } else if (rawType.includes('error')) {
        type = 'error'
      }

      return {
        id: activity.id,
        type,
        message: activity.description,
        timestamp: new Date(activity.timestamp).toLocaleString('id-ID', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
      }
    }) ?? []

  return (
    <>
      <DashboardHeader
        title="Dashboard"
        description="University Course Timetabling System Overview"
      />
      <main className="flex-1 overflow-x-hidden overflow-y-auto p-3 sm:p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl space-y-4 sm:space-y-6 min-w-0">
            {/* Welcome Banner */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary/10 via-primary/5 to-background border border-primary/20 p-6 lg:p-8">
              <div className="relative z-10">
                <h2 className="text-2xl lg:text-3xl font-bold text-foreground mb-2">
                  Selamat Datang di UCTP
                </h2>
                <p className="text-muted-foreground max-w-2xl">
                  Sistem penjadwalan kuliah terpadu dengan optimisasi cerdas. 
                  Pantau statistik, kelola jadwal, dan optimalkan alokasi sumber daya kampus.
                </p>
              </div>
              <div className="absolute right-0 top-0 w-64 h-full opacity-10">
                <div className="absolute right-8 top-1/2 -translate-y-1/2 w-48 h-48 rounded-full border-4 border-primary" />
                <div className="absolute right-16 top-1/2 -translate-y-1/2 w-32 h-32 rounded-full border-2 border-primary" />
              </div>
            </div>

            {/* Stats Overview */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-foreground">Ringkasan Sistem</h3>
                <span className="text-sm text-muted-foreground">{statsData?.semester ?? 'Semester Aktif'}</span>
              </div>
              <StatCards stats={statCardsData} />
            </section>

            {/* Charts Row */}
            <section className="grid gap-4 sm:gap-6 grid-cols-1 lg:grid-cols-2">
              <FitnessChart data={fitnessChartData} />
              <RoomUtilizationChart data={roomChartData} />
            </section>

            {/* Dashboard Note */}
            <Card className="border-border/60 bg-muted/20">
              <CardContent className="py-4 text-sm text-muted-foreground">
                Preview jadwal dipindahkan ke halaman Optimization Detail (`view-simple` dan `view-complex`) agar data yang ditampilkan selalu sesuai optimization context.
              </CardContent>
            </Card>

            {/* Bottom Row */}
            <section className="grid gap-4 sm:gap-6 grid-cols-1 lg:grid-cols-2">
              <WeeklyDistributionChart data={weeklyChartData} />
              <RecentActivity activities={recentActivities} />
            </section>
          </div>
        </main>
    </>
  )
}
