import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import {
  ArrowLeft,
  Settings2,
  Clock,
  Target,
  AlertTriangle,
  XCircle,
  Activity,
} from 'lucide-react';

import { DashboardHeader } from '@/components/dashboard-header';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useOptimizationWS,
  useRunOptimizationWS,
  useOptimizationWebSocket,
} from '@/integrations/api/optimization/optimization-websocket.hooks';
import { OptimizationStatus } from '@/integrations/api/optimization/optimization.types';
import { CostConvergenceChart } from '@/components/optimization/charts/cost-convergence-chart';
import type {
  InitialPlacementFailureReason,
  OptimizationFailureDetails,
  OptimizationHistoryItem,
  OperatorStat,
  ViolationsData,
} from '@/integrations/api/optimization/optimization.types';
import { toast } from 'sonner';
import { AuthenticatedLayout } from '@/components/authenticated-layout';
import { ActiveOptimizationCard } from '@/components/optimization/active-optimization-card';
import { useValidateWithWorker } from '@/integrations/api/schedules';
import type { WorkerConstraintValidationResult } from '@/integrations/api/schedules';
import { requireAuthBeforeLoad } from '@/lib/route-auth';
import { calculateMetricsFromHistory } from '@/lib/optimization-metrics';
import {
  MetricCard,
  OperatorStatsPanel,
  ViolationCard,
} from '@/components/optimization/detail/optimization-overview-panel';
import { ViolationsPanel } from '@/components/optimization/detail/optimization-violations-panel';
import { ConfigurationPanel } from '@/components/optimization/detail/optimization-configuration-panel';
import { HistoryPanel } from '@/components/optimization/detail/optimization-history-panel';
import { OptimizationDetailSkeleton } from '@/components/optimization/detail/optimization-detail-skeleton';
import { OptimizationDetailHeader } from '@/components/optimization/detail/optimization-detail-header';
import { getEffectiveAlgorithmPresentation } from '@/components/optimization/detail/optimization-detail.helpers';

export const Route = createFileRoute('/optimization/detail/$id')({
  beforeLoad: ({ location }) => requireAuthBeforeLoad(location),
  component: OptimizationDetailPage,
});

function OptimizationDetailPage() {
  const { id } = Route.useParams();
  const { data: optimization, isLoading } = useOptimizationWS(id);
  const { cancelOptimization } = useRunOptimizationWS();
  const [isCancelling, setIsCancelling] = useState(false);
  const [currentValidation, setCurrentValidation] =
    useState<WorkerConstraintValidationResult | null>(null);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const validateMutation = useValidateWithWorker();

  // Initialize WebSocket connection for real-time updates
  useOptimizationWebSocket();

  if (isLoading) {
    return (
      <AuthenticatedLayout>
        <OptimizationDetailSkeleton />
      </AuthenticatedLayout>
    );
  }

  if (!optimization) {
    return (
      <AuthenticatedLayout>
        <div className="flex flex-col items-center justify-center min-h-[400px]">
          <XCircle className="h-12 w-12 text-destructive mb-4" />
          <h2 className="text-xl font-semibold">Optimization Not Found</h2>
          <p className="text-muted-foreground">
            The optimization you're looking for doesn't exist.
          </p>
          <Link to="/optimization">
            <Button variant="outline" className="mt-4">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to List
            </Button>
          </Link>
        </div>
      </AuthenticatedLayout>
    );
  }

  const config = optimization.config || optimization.parameters;
  const history = optimization.history || [];
  const algorithmPresentation = getEffectiveAlgorithmPresentation(
    optimization.algorithmType,
    config?.tabuSearchEnabled,
  );

  const metrics = calculateMetricsFromHistory(
    history,
    optimization.duration as string | undefined,
  );
  const operatorStats: OperatorStat[] = optimization.operatorStats || [];
  const violations: ViolationsData | undefined = optimization.violations;

  const chartData: OptimizationHistoryItem[] = history.map(
    (h: OptimizationHistoryItem) => ({
      iteration: h.iteration,
      currentCost: h.currentCost,
      bestCost: h.bestCost,
      temperature: h.temperature,
      hardViolations: h.hardViolations,
      softViolations: h.softViolations,
      tabuListSize: h.tabuListSize,
    }),
  );

  const handleCancel = async () => {
    if (isCancelling) return;
    setIsCancelling(true);
    try {
      await cancelOptimization(id);
      toast.success('Optimization cancelled');
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Failed to cancel optimization',
      );
    } finally {
      setIsCancelling(false);
    }
  };

  const handleRefreshCurrentConstraints = async () => {
    try {
      const result = await validateMutation.mutateAsync({
        optimizationId: id,
        changes: [],
      });
      setCurrentValidation(result);
      setCheckedAt(new Date().toISOString());
      toast.success('Current schedule constraints refreshed');
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Failed to refresh current constraints',
      );
    }
  };

  return (
    <AuthenticatedLayout>
      <DashboardHeader
        title={optimization.name || 'Optimization Detail'}
        description={`${algorithmPresentation.typeLabel} • Started ${new Date(optimization.createdAt).toLocaleString('id-ID')}`}
      />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <OptimizationDetailHeader
            id={id}
            name={optimization.name || 'Optimization Detail'}
            status={optimization.status}
            createdAt={optimization.createdAt}
            duration={metrics?.duration}
            isCancelling={isCancelling}
            onCancel={handleCancel}
          />

          {optimization.failureCode === 'INITIAL_SOLUTION_INFEASIBLE' ? (
            <InitialSolutionFailurePanel
              details={optimization.failureDetails}
              unplacedCount={optimization.unplacedCount ?? 0}
            />
          ) : optimization.status === OptimizationStatus.FAILED ? (
            <Card className="border-red-500/40 bg-red-500/5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base text-red-700 dark:text-red-300">
                  <XCircle className="h-5 w-5" />
                  Optimization failed
                </CardTitle>
                <CardDescription>
                  {optimization.errorMessage ??
                    'The optimization worker could not complete this run.'}
                </CardDescription>
              </CardHeader>
            </Card>
          ) : null}

          {/* Main Content Tabs */}
          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="grid w-full grid-cols-4 lg:w-fit">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="violations">Violations</TabsTrigger>
              <TabsTrigger value="config">Configuration</TabsTrigger>
              <TabsTrigger value="history">History</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6">
              {/* Active Optimization Card - shown only when running */}
              {optimization.status === OptimizationStatus.RUNNING &&
                history.length > 0 && (
                  <ActiveOptimizationCard
                    data={{
                      optimizationId: id,
                      iteration: history[history.length - 1].iteration,
                      currentCost: history[history.length - 1].currentCost,
                      bestCost: history[history.length - 1].bestCost,
                      temperature: history[history.length - 1].temperature,
                      hardViolations:
                        history[history.length - 1].hardViolations,
                      softViolations:
                        history[history.length - 1].softViolations,
                      tabuHits: history[history.length - 1].tabuHits ?? 0,
                      tabuSize:
                        history[history.length - 1].tabuListSize ??
                        history[history.length - 1].tabuSize ??
                        0,
                      progress: config?.maxIterations
                        ? (history[history.length - 1].iteration /
                            (config.maxIterations as number)) *
                          100
                        : 0,
                      initialCost:
                        history[0]?.bestCost ?? history[0]?.currentCost ?? 0,
                      improvement: history[history.length - 1].improvement ?? 0,
                      timestamp: Date.now(),
                      acceptedMoves:
                        history[history.length - 1].acceptedMoves ?? 0,
                      rejectedMoves:
                        history[history.length - 1].rejectedMoves ?? 0,
                      totalReheats:
                        history[history.length - 1].totalReheats ?? 0,
                      convergenceIteration:
                        history[history.length - 1].convergenceIteration ?? 0,
                      stagnationCount:
                        history[history.length - 1].stagnationCount ?? 0,
                      phase: history[history.length - 1].phase ?? 'phase1',
                    }}
                    maxIterations={(config?.maxIterations as number) ?? 20000}
                    onStop={handleCancel}
                    isStopping={isCancelling}
                  />
                )}

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <MetricCard
                  title="Best Cost"
                  value={metrics?.finalCost?.toFixed(2) ?? 'N/A'}
                  subtitle={
                    metrics?.initialCost
                      ? `From ${metrics.initialCost.toFixed(2)}`
                      : undefined
                  }
                  icon={Target}
                  color="green"
                  trend={
                    metrics?.improvement !== undefined
                      ? `${metrics.improvement.toFixed(1)}%↓`
                      : undefined
                  }
                />
                <MetricCard
                  title="Iterations"
                  value={metrics?.totalIterations?.toLocaleString() ?? 'N/A'}
                  subtitle={`of ${config?.maxIterations?.toLocaleString() ?? '?'}`}
                  icon={Activity}
                  color="blue"
                  progress={
                    config?.maxIterations && metrics?.totalIterations
                      ? (metrics.totalIterations / config.maxIterations) * 100
                      : undefined
                  }
                />
                <MetricCard
                  title="Duration"
                  value={metrics?.duration ?? 'N/A'}
                  subtitle="Total time"
                  icon={Clock}
                  color="amber"
                />
                <MetricCard
                  title="Algorithm Type"
                  value={algorithmPresentation.typeLabel}
                  subtitle={algorithmPresentation.description}
                  icon={Settings2}
                  color="purple"
                />
              </div>

              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4" />
                      Constraint Violations
                    </CardTitle>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleRefreshCurrentConstraints}
                      disabled={validateMutation.isPending}
                    >
                      {validateMutation.isPending
                        ? 'Checking...'
                        : 'Refresh Current State'}
                    </Button>
                  </div>
                  <CardDescription>
                    Overview data is historical snapshot from optimization run.
                    Use refresh to check current schedule state.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-4">
                    <ViolationCard
                      title="Hard Violations"
                      value={metrics?.hardViolations ?? 0}
                      type="hard"
                    />
                    <ViolationCard
                      title="Soft Violations"
                      value={metrics?.softViolations ?? 0}
                      type="soft"
                    />
                    <ViolationCard
                      title="Total Violations"
                      value={
                        (metrics?.hardViolations ?? 0) +
                        (metrics?.softViolations ?? 0)
                      }
                      type="total"
                    />
                  </div>

                  {currentValidation && (
                    <div className="mt-4 rounded-lg border border-border/60 bg-muted/20 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium">
                          Current Schedule Check
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {checkedAt
                            ? `Checked at ${new Date(checkedAt).toLocaleString()}`
                            : ''}
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Hard: {currentValidation.summary.hardViolationCount} •
                        Soft: {currentValidation.summary.softViolationCount} •
                        Score:{' '}
                        {(currentValidation.summary.score * 100).toFixed(1)}%
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Cost Convergence Chart */}
              {chartData.length > 0 && (
                <CostConvergenceChart data={chartData} />
              )}

              {/* Operator Statistics */}
              {operatorStats.length > 0 && (
                <OperatorStatsPanel operatorStats={operatorStats} />
              )}
            </TabsContent>

            <TabsContent value="violations" className="space-y-6">
              {violations &&
              (violations.hard.length > 0 || violations.soft.length > 0) ? (
                <ViolationsPanel
                  violations={violations}
                  onRefreshCurrentState={handleRefreshCurrentConstraints}
                  isRefreshing={validateMutation.isPending}
                  currentValidation={currentValidation}
                  checkedAt={checkedAt}
                />
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Constraint Violations Detail
                    </CardTitle>
                    <CardDescription>
                      No violation data available for this optimization run.
                    </CardDescription>
                  </CardHeader>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="config">
              <ConfigurationPanel config={config} />
            </TabsContent>

            <TabsContent value="history">
              <HistoryPanel history={history} />
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </AuthenticatedLayout>
  );
}

const FAILURE_REASON_LABELS: Record<InitialPlacementFailureReason, string> = {
  no_lecturer: 'Dosen belum ditentukan',
  no_compatible_room: 'Tidak ada ruangan yang kompatibel',
  no_conflict_free_room_for_any_valid_slot:
    'Semua kombinasi ruang dan waktu mengalami konflik',
  no_valid_timeslot_due_to_audience_conflict:
    'Semua slot berbenturan dengan kelompok mahasiswa',
  no_valid_timeslot_due_to_lecturer_conflict:
    'Semua slot berbenturan dengan jadwal dosen',
  mixed_constraints: 'Terhalang beberapa batasan sekaligus',
  greedy_order_miss:
    'Urutan penempatan awal tidak menemukan kombinasi yang layak',
};

function InitialSolutionFailurePanel({
  details,
  unplacedCount,
}: {
  details?: OptimizationFailureDetails | null;
  unplacedCount: number;
}) {
  const unplacedClasses = details?.unplacedClasses ?? [];

  return (
    <Card className="border-red-500/40 bg-red-500/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-red-700 dark:text-red-300">
          <AlertTriangle className="h-5 w-5" />
          Solusi awal tidak layak
        </CardTitle>
        <CardDescription>
          {unplacedCount} kelas tidak dapat ditempatkan. Solver tidak dijalankan
          dan tidak ada jadwal parsial yang disimpan.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {details ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border/60 bg-background/70 p-3">
              <p className="text-xs text-muted-foreground">Total kelas</p>
              <p className="text-lg font-semibold">{details.totalClasses}</p>
            </div>
            <div className="rounded-lg border border-border/60 bg-background/70 p-3">
              <p className="text-xs text-muted-foreground">
                Sempat ditempatkan
              </p>
              <p className="text-lg font-semibold">{details.placedCount}</p>
            </div>
            <div className="rounded-lg border border-red-500/20 bg-background/70 p-3">
              <p className="text-xs text-muted-foreground">Tidak ditempatkan</p>
              <p className="text-lg font-semibold text-red-600">
                {unplacedCount}
              </p>
            </div>
          </div>
        ) : null}

        {unplacedClasses.map((item, index) => (
          <div
            key={`${item.courseCode}-${item.className}-${index}`}
            className="rounded-xl border border-border/70 bg-background/80 p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">
                  {item.courseCode} - {item.courseName}
                </p>
                <p className="text-sm text-muted-foreground">
                  Kelas {item.className} ·{' '}
                  {item.prodi.join(', ') || 'Prodi tidak diketahui'} ·{' '}
                  {item.participants} peserta
                </p>
              </div>
              <Badge variant="destructive">
                {FAILURE_REASON_LABELS[item.reason]}
              </Badge>
            </div>

            {item.diagnostics ? (
              <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                <span>
                  Ruang kompatibel:{' '}
                  {item.diagnostics.compatibleRoomsIgnoringCapacityCount}
                </span>
                <span>
                  Ruang cukup kapasitas:{' '}
                  {item.diagnostics.sufficientCapacityRoomsCount}
                </span>
                <span>
                  Slot valid sebelum ruang:{' '}
                  {item.diagnostics.validSlotsBeforeRoomAssignmentCount}
                </span>
              </div>
            ) : null}
          </div>
        ))}

        {unplacedClasses.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Detail kelas belum tersedia. Jalankan ulang setelah migrasi database
            dan worker terbaru aktif.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
