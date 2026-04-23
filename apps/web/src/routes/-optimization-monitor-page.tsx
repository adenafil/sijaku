import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  Activity,
  Target,
  Thermometer,
  AlertTriangle,
  ListX,
  Loader2,
  Pause,
  BarChart3,
  Flame,
  TrendingDown,
  Wifi,
  WifiOff,
  Zap,
  CheckCircle2,
  Clock,
  Hash,
  Gauge,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";

import { DashboardHeader } from "@/components/dashboard-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { AuthenticatedLayout } from "@/components/authenticated-layout";
import {
  CostConvergenceChart,
  TemperatureChart,
  ViolationsChart,
  TabuListChart,
} from "@/components/optimization/charts";
import {
  useOptimizationWebSocket,
  useOptimizationProgressWS,
  useOptimizationWS,
  useRunOptimizationWS,
} from "@/integrations/api/optimization/optimization-websocket.hooks";
import {
  deriveOptimizationMonitorPresentation,
  type ChartDataPoint,
} from "./-optimization-monitor.presentation";

type ChartTab = "cost" | "temperature" | "violations" | "tabu";

export function OptimizationMonitorPage() {
  const { id } = useParams({ from: "/optimization/monitor/$id" });
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [activeTab, setActiveTab] = useState<ChartTab>("cost");
  const [isCancelling, setIsCancelling] = useState(false);
  const lastIterationRef = useRef<number>(-1);
  const navigate = useNavigate();

  useOptimizationWebSocket();
  const { cancelOptimization } = useRunOptimizationWS();
  const { data: optimizationConfig } = useOptimizationWS(id);
  const { data: progressData, isConnected } = useOptimizationProgressWS(id, true);

  useEffect(() => {
    if (!progressData || progressData.iteration <= 0) return;
    if (progressData.status === "COMPLETED" || progressData.status === "FAILED" || progressData.status === "CANCELLED") {
      return;
    }

    if (progressData.iteration <= lastIterationRef.current) return;
    lastIterationRef.current = progressData.iteration;

    const newPoint: ChartDataPoint = {
      iteration: progressData.iteration,
      currentCost: progressData.currentCost ?? 0,
      bestCost: progressData.bestCost ?? 0,
      temperature: progressData.temperature ?? 0,
      hardViolations: progressData.hardViolations ?? 0,
      softViolations: progressData.softViolations ?? 0,
      tabuHits: progressData.tabuHits ?? 0,
      tabuListSize: progressData.tabuSize ?? 0,
      isReheating: false,
    };

    setChartData((prev) => {
      const newData = [...prev, newPoint];
      return newData.length > 1000 ? newData.slice(-1000) : newData;
    });
  }, [progressData]);

  const monitorView = deriveOptimizationMonitorPresentation({
    optimizationConfig,
    progressData,
    chartData,
  });
  const isRunning = monitorView.isRunning;

  const handleStopOptimization = async () => {
    if (isCancelling) return;

    setIsCancelling(true);

    try {
      await cancelOptimization(id);
      toast.info("Optimization stopped");
      await navigate({ to: "/optimization" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to stop optimization");
      setIsCancelling(false);
    }
  };

  const ConnectionIcon = isConnected ? Wifi : WifiOff;
  const connectionColor = isConnected ? "text-emerald-500" : "text-destructive";
  const connectionBg = isConnected ? "bg-emerald-500/10" : "bg-destructive/10";
  const connectionBorder = isConnected ? "border-emerald-500/20" : "border-destructive/20";

  const tabs: { id: ChartTab; label: string; icon: React.ElementType; description: string }[] = [
    { id: "cost", label: "Cost Convergence", icon: BarChart3, description: "Track cost improvement over iterations" },
    { id: "temperature", label: "Temperature", icon: Flame, description: "Simulated annealing cooling schedule" },
    { id: "violations", label: "Violations", icon: AlertTriangle, description: "Hard & soft constraint violations" },
    { id: "tabu", label: "Tabu Search", icon: ListX, description: "Tabu list hits and size" },
  ];

  return (
    <AuthenticatedLayout>
      <DashboardHeader title="Optimization Monitor" description="Real-time monitoring of SA + Tabu Search algorithm" />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Navigation & Connection Status */}
          <div className="flex items-center justify-between">
            <Link to="/optimization/detail/$id" params={{ id }} className="group inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors">
              <div className="flex items-center justify-center w-8 h-8 rounded-lg border border-border/60 bg-muted/50 mr-3 group-hover:border-primary/30 group-hover:bg-primary/5 transition-colors">
                <ArrowLeft className="h-4 w-4" />
              </div>
              <span>Back to Details</span>
            </Link>

            <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${connectionBg} ${connectionBorder}`}>
              <ConnectionIcon className={`h-3.5 w-3.5 ${connectionColor}`} />
              <span className={connectionColor}>{isConnected ? "Live WebSocket" : "Disconnected"}</span>
            </div>
          </div>

          {/* Status Hero Section */}
          <Card className="relative overflow-hidden border-primary/20 bg-gradient-to-br from-card via-card to-muted/30">
            {/* Background decoration */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-chart-2/5 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2" />

            <CardHeader className="relative pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <div className="p-3 rounded-xl bg-primary/10 border border-primary/20">
                      <Activity className="h-6 w-6 text-primary" />
                    </div>
                    {isRunning && (
                      <span className="absolute -top-1 -right-1 flex h-3 w-3">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                        <span className="relative inline-flex h-3 w-3 rounded-full bg-primary" />
                      </span>
                    )}
                  </div>
                  <div>
                    <CardTitle className="text-xl font-semibold">Optimization Progress</CardTitle>
                    <CardDescription className="mt-1">Monitoring real-time algorithm execution</CardDescription>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <Badge
                    variant="outline"
                    className={`
                      px-3 py-1 h-8 text-sm font-medium
                      ${isRunning ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 animate-pulse" : ""}
                      ${monitorView.status === "COMPLETED" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" : ""}
                      ${(monitorView.status === "FAILED" || monitorView.status === "CANCELLED") ? "bg-destructive/10 text-destructive border-destructive/20" : ""}
                    `}
                  >
                    {isRunning && <div className="w-2 h-2 rounded-full bg-amber-500 mr-2 animate-pulse" />}
                    {monitorView.status === "COMPLETED" && <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />}
                    {monitorView.status}
                  </Badge>

                  {isRunning && (
                    <Button
                      variant="destructive"
                      size="sm"
                      className="h-8 gap-1.5"
                      onClick={handleStopOptimization}
                      disabled={isCancelling}
                    >
                      {isCancelling ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Pause className="h-3.5 w-3.5" />
                      )}
                      {isCancelling ? "Stopping..." : "Stop"}
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="relative pt-0 space-y-6">
              {/* Progress Section */}
              <div className="space-y-3">
                <div className="flex items-end justify-between">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-bold tracking-tight">{monitorView.displayProgressPercent.toFixed(1)}%</span>
                      <span className="text-sm text-muted-foreground mb-1">{monitorView.status === "COMPLETED" ? "Done" : "Progress"}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                      <Hash className="h-4 w-4" />
                      <span>{monitorView.progressDetail}</span>
                    </div>
                    <div className="mt-1 text-sm text-muted-foreground">{monitorView.progressLabel}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">{monitorView.timeLabel}</div>
                    <div className="text-sm font-medium flex items-center gap-1.5 justify-end">
                      <Clock className="h-3.5 w-3.5" />
                      {monitorView.timeValue}
                    </div>
                  </div>
                </div>

                {/* Progress bar with milestones */}
                <div className="relative">
                  <Progress value={monitorView.displayProgressPercent} className="h-3" />
                  {/* Milestone markers */}
                  <div className="absolute top-0 left-0 right-0 h-3 flex justify-between px-0">
                    {[25, 50, 75].map((milestone) => (
                      <div key={milestone} className={`w-0.5 h-full transition-colors duration-300 ${monitorView.displayProgressPercent >= milestone ? "bg-primary/30" : "bg-transparent"}`} style={{ marginLeft: `${milestone}%` }} />
                    ))}
                  </div>
                </div>

                {/* Milestone labels */}
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Start</span>
                  <span className="hidden sm:inline">25%</span>
                  <span className="hidden sm:inline">50%</span>
                  <span className="hidden sm:inline">75%</span>
                  <span>Complete</span>
                </div>
              </div>

              <Separator className="bg-border/50" />

              {/* Stats Grid - 2 columns x 3 rows */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Best Cost */}
                <StatCard
                  title="Best Cost"
                  value={monitorView.bestCost?.toLocaleString() ?? "—"}
                  subtitle={monitorView.bestCost !== null ? `↓ ${monitorView.improvement}% from initial` : undefined}
                  icon={Target}
                  trend={Number(monitorView.improvement) > 0 ? "down" : undefined}
                  trendValue={`${monitorView.improvement}%`}
                  color="chart-1"
                  isLive={isRunning}
                />

                {/* Current Cost */}
                <StatCard
                  title="Current Cost"
                  value={monitorView.currentCost?.toLocaleString() ?? "—"}
                  subtitle={
                    monitorView.currentCost !== null && monitorView.bestCost !== null
                      ? `Δ ${Math.abs(monitorView.currentCost - monitorView.bestCost).toFixed(0)}`
                      : undefined
                  }
                  icon={Gauge}
                  color="chart-2"
                  isLive={isRunning}
                />

                {/* Temperature */}
                <StatCard title="Temperature" value={monitorView.temperature !== null ? monitorView.temperature.toExponential(2) : "—"} subtitle="Cooling schedule" icon={Thermometer} color="chart-4" isLive={isRunning} />

                {/* Hard Violations */}
                <StatCard
                  title="Hard Violations"
                  value={monitorView.hardViolations?.toString() ?? "—"}
                  subtitle={monitorView.hardViolations === 0 ? "All constraints satisfied" : monitorView.hardViolations !== null ? "Constraints violated" : undefined}
                  icon={AlertTriangle}
                  status={monitorView.hardViolations === 0 ? "success" : monitorView.hardViolations ? "error" : "neutral"}
                  color="chart-5"
                  isLive={isRunning}
                />

                {/* Soft Violations */}
                <StatCard
                  title="Soft Violations"
                  value={monitorView.softViolations?.toString() ?? "—"}
                  subtitle="Preference violations"
                  icon={Zap}
                  status={monitorView.softViolations === 0 ? "success" : monitorView.softViolations && monitorView.softViolations < 50 ? "warning" : "neutral"}
                  color="chart-3"
                  isLive={isRunning}
                />

                {/* Tabu Hits */}
                <StatCard title="Tabu Hits" value={monitorView.tabuHits?.toLocaleString() ?? "—"} subtitle={monitorView.tabuListSize !== null ? `List size: ${monitorView.tabuListSize}` : undefined} icon={ListX} color="primary" isLive={isRunning} />
              </div>
            </CardContent>
          </Card>

          {/* Charts Section */}
          <div className="space-y-4">
            {/* Segmented Tab Control */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                <h3 className="text-lg font-semibold">Live Analytics</h3>
              </div>

              <div className="flex p-1 bg-muted/50 rounded-lg border border-border/60">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`
                        relative flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all duration-200
                        ${isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted"}
                      `}
                    >
                      {isActive && <span className="absolute inset-0 bg-card rounded-md shadow-sm border border-border/60" />}
                      <span className="relative flex items-center gap-1.5">
                        <Icon className="h-4 w-4" />
                        <span className="hidden sm:inline">{tab.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chart Description */}
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <ChevronRight className="h-4 w-4" />
              <span>{tabs.find((t) => t.id === activeTab)?.description}</span>
            </div>

            {/* Chart Content */}
            {activeTab === "cost" && (
              <CostConvergenceChart
                data={chartData.map((d) => ({
                  iteration: d.iteration,
                  currentCost: d.currentCost,
                  bestCost: d.bestCost,
                }))}
                maxPoints={500}
                isLive={isRunning}
              />
            )}

            {activeTab === "temperature" && (
              <TemperatureChart
                data={chartData.map((d) => ({
                  iteration: d.iteration,
                  temperature: d.temperature,
                  isReheating: d.isReheating,
                }))}
                maxPoints={500}
                isLive={isRunning}
              />
            )}

            {activeTab === "violations" && (
              <ViolationsChart
                data={chartData.map((d) => ({
                  iteration: d.iteration,
                  hardViolations: d.hardViolations,
                  softViolations: d.softViolations,
                }))}
                maxPoints={500}
                isLive={isRunning}
              />
            )}

            {activeTab === "tabu" && (
              <TabuListChart
                data={chartData.map((d) => ({
                  iteration: d.iteration,
                  tabuHits: d.tabuHits,
                  tabuListSize: d.tabuListSize,
                }))}
                maxPoints={500}
                isLive={isRunning}
              />
            )}
          </div>
        </div>
      </main>
    </AuthenticatedLayout>
  );
}

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ElementType;
  color: string;
  trend?: "up" | "down";
  trendValue?: string;
  status?: "success" | "warning" | "error" | "neutral";
  isLive?: boolean;
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
  trend,
  trendValue,
  status = "neutral",
  isLive = false,
}: StatCardProps) {
  const colorClasses: Record<string, { bg: string; border: string; text: string }> = {
    "chart-1": { bg: "bg-chart-1/10", border: "border-chart-1/20", text: "text-chart-1" },
    "chart-2": { bg: "bg-chart-2/10", border: "border-chart-2/20", text: "text-chart-2" },
    "chart-3": { bg: "bg-chart-3/10", border: "border-chart-3/20", text: "text-chart-3" },
    "chart-4": { bg: "bg-chart-4/10", border: "border-chart-4/20", text: "text-chart-4" },
    "chart-5": { bg: "bg-chart-5/10", border: "border-chart-5/20", text: "text-chart-5" },
    primary: { bg: "bg-primary/10", border: "border-primary/20", text: "text-primary" },
  };

  const statusColors = {
    success: "bg-emerald-500/10 border-emerald-500/20",
    warning: "bg-amber-500/10 border-amber-500/20",
    error: "bg-rose-500/10 border-rose-500/20",
    neutral: colorClasses[color]?.bg + " " + colorClasses[color]?.border,
  };

  const iconColors = {
    success: "text-emerald-600 dark:text-emerald-400",
    warning: "text-amber-600 dark:text-amber-400",
    error: "text-rose-600 dark:text-rose-400",
    neutral: colorClasses[color]?.text || "text-primary",
  };

  return (
    <div
      className={`
        relative overflow-hidden rounded-xl border p-4 transition-all duration-300
        hover:shadow-md hover:-translate-y-0.5
        ${statusColors[status]}
      `}
    >
      {isLive && (
        <div className="absolute top-3 right-3">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
          </span>
        </div>
      )}

      <div className="flex items-start justify-between">
        <div className={`p-2 rounded-lg bg-background/80 ${iconColors[status]}`}>
          <Icon className="h-4 w-4" />
        </div>
        {trend && trendValue && (
          <div
            className={`flex items-center gap-0.5 text-xs font-medium ${
              trend === "down" ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            <TrendingDown className={`h-3 w-3 ${trend === "up" ? "rotate-180" : ""}`} />
            {trendValue}
          </div>
        )}
      </div>

      <div className="mt-3">
        <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          {title}
        </div>
        <div className="mt-1 text-xl font-bold tracking-tight text-foreground">
          {value}
        </div>
        {subtitle && (
          <div className="mt-1 text-xs text-muted-foreground line-clamp-1">
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}
