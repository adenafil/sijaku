import { createFileRoute, useParams, Link } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { ArrowLeft, Activity, Target, Thermometer, AlertTriangle, ListX, RotateCcw, BarChart3, Flame, TrendingDown, Wifi, WifiOff } from "lucide-react";

import { DashboardHeader } from "@/components/dashboard-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatCard } from "@/components/optimization/stats-card";
import { CostConvergenceChart, TemperatureChart, ViolationsChart, TabuListChart } from "@/components/optimization/charts";
import { AuthenticatedLayout } from "@/components/authenticated-layout";
import {
  useOptimizationWebSocket,
  useOptimizationProgressWS,
  useOptimizationWS,
} from "@/integrations/api/optimization/optimization-websocket.hooks";

export const Route = createFileRoute("/optimization/monitor/$id")({
  component: RouteComponent,
});

interface ChartDataPoint {
  iteration: number;
  currentCost: number;
  bestCost: number;
  temperature: number;
  hardViolations: number;
  softViolations: number;
  tabuHits: number;
  tabuListSize: number;
  isReheating: boolean;
}

function RouteComponent() {
  const { id } = useParams({ from: "/optimization/monitor/$id" });
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [optimizationStatus, setOptimizationStatus] = useState<"RUNNING" | "COMPLETED" | "FAILED" | "IDLE">("IDLE");
  const lastIterationRef = useRef<number>(-1);

  // WebSocket connection + data hooks
  useOptimizationWebSocket();
  const { data: optimizationConfig } = useOptimizationWS(id);
  const { data: progressData, isConnected } = useOptimizationProgressWS(id, true);

  // Accumulate chart data from WS progress updates
  useEffect(() => {
    if (!progressData || progressData.iteration <= 0) return;

    // Deduplicate: skip if we already recorded this iteration
    if (progressData.iteration <= lastIterationRef.current) return;
    lastIterationRef.current = progressData.iteration;

    const newPoint: ChartDataPoint = {
      iteration: progressData.iteration,
      currentCost: progressData.currentCost ?? 0,
      bestCost: progressData.bestCost ?? 0,
      temperature: progressData.temperature ?? 0,
      hardViolations: progressData.hardViolations ?? 0,
      softViolations: progressData.softViolations ?? 0,
      // v2.4.0: tabuHits now counts rejections, tabuSize is the list size
      tabuHits: progressData.tabuHits ?? 0,
      tabuListSize: progressData.tabuSize ?? 0,
      isReheating: false,
    };

    setChartData((prev) => {
      const newData = [...prev, newPoint];
      return newData.length > 1000 ? newData.slice(-1000) : newData;
    });
  }, [progressData]);

  // Derive optimization status from WS data
  useEffect(() => {
    if (optimizationConfig?.status === "FAILED") {
      setOptimizationStatus("FAILED");
      return;
    }
    if (optimizationConfig?.status === "CANCELLED") {
      setOptimizationStatus("FAILED");
      return;
    }
    if (progressData) {
      if (progressData.progress >= 1) {
        setOptimizationStatus("COMPLETED");
      } else {
        setOptimizationStatus("RUNNING");
      }
    }
  }, [progressData, optimizationConfig]);

  // Calculate stats from chart data
  const latestData = chartData[chartData.length - 1];
  const initialData = chartData[0];

  const maxIterations = optimizationConfig?.parameters?.maxIterations ?? optimizationConfig?.config?.maxIterations ?? 20000;

  const progress =
    latestData && initialData
      ? {
          currentIteration: latestData.iteration,
          maxIterations,
          percentage: Math.min((latestData.iteration / maxIterations) * 100, 100),
          currentCost: latestData.currentCost,
          bestCost: latestData.bestCost,
          temperature: latestData.temperature,
          hardViolations: latestData.hardViolations,
          softViolations: latestData.softViolations,
          tabuHits: latestData.tabuHits,
          tabuListSize: latestData.tabuListSize,
        }
      : null;

  const improvement = initialData && latestData ? (((initialData.currentCost - latestData.bestCost) / initialData.currentCost) * 100).toFixed(1) : "0";

  const isRunning = optimizationStatus === "RUNNING";

  // Connection status indicator
  const ConnectionIcon = isConnected ? Wifi : WifiOff;
  const connectionColor = isConnected ? "text-emerald-500" : "text-destructive";
  const connectionText = isConnected ? "Connected" : "Disconnected";

  return (
    <AuthenticatedLayout>
      <DashboardHeader title="Optimization Monitor" description="Real-time monitoring of optimization progress" />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Back Navigation */}
          <div className="flex items-center justify-between">
            <Link to="/optimization/detail/$id" params={{ id }} className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Optimization Details
            </Link>

            <div className="flex items-center gap-2 text-sm">
              <ConnectionIcon className={`h-4 w-4 ${connectionColor}`} />
              <span className={connectionColor}>{connectionText}</span>
            </div>
          </div>

          {/* Control Panel */}
          <Card className="border-border/60 shadow-sm">
            <CardHeader className="pb-4 bg-muted/30">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10 border border-primary/20">
                    <Activity className="size-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">Optimization Progress</CardTitle>
                    <p className="text-sm text-muted-foreground">Monitor and control the optimization process</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className={`
                      ${isRunning ? "animate-pulse bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30" : ""}
                      ${optimizationStatus === "COMPLETED" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" : ""}
                      ${optimizationStatus === "FAILED" ? "bg-destructive/10 text-destructive border-destructive/20" : ""}
                    `}
                  >
                    {isRunning && <div className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5 animate-pulse" />}
                    {optimizationStatus}
                  </Badge>
                  {isRunning && (
                    <Button variant="outline" size="sm">
                      <RotateCcw className="mr-2 size-4" />
                      Reset
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="space-y-6">
                {/* Progress Bar */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground font-medium">Optimization Progress</span>
                    <span className="text-foreground font-semibold">{progress ? `${progress.currentIteration.toLocaleString()} / ${progress.maxIterations.toLocaleString()}` : "Loading..."}</span>
                  </div>
                  <Progress value={progress?.percentage || 0} className="h-3" />
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{progress?.percentage.toFixed(1) || 0}% Complete</span>
                    <span>ETA: ~5 minutes remaining</span>
                  </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  <StatCard
                    title="Best Cost"
                    value={progress?.bestCost.toLocaleString() || "N/A"}
                    subtitle={progress ? `found at iter ${progress.currentIteration}` : undefined}
                    icon={<Target className="h-5 w-5" />}
                    color="green"
                    trend={progress ? { direction: "down", value: `${improvement}%`, label: "vs initial" } : undefined}
                  />
                  <StatCard title="Current Cost" value={progress?.currentCost.toLocaleString() || "N/A"} icon={<Activity className="h-5 w-5" />} color="blue" isUpdating={isRunning} />
                  <StatCard title="Temperature" value={progress ? progress.temperature.toExponential(2) : "N/A"} icon={<Thermometer className="h-5 w-5" />} color="amber" />
                  <StatCard title="Hard Violations" value={progress?.hardViolations ?? "N/A"} icon={<AlertTriangle className="h-5 w-5" />} color="red" />
                  <StatCard title="Soft Violations" value={progress?.softViolations ?? "N/A"} icon={<TrendingDown className="h-5 w-5" />} color="purple" />
                  {/* v2.4.0: tabuHits counts rejections, tabuSize is list size */}
                  <StatCard
                    title="Tabu Hits"
                    value={progress ? progress.tabuHits.toLocaleString() : "N/A"}
                    subtitle={progress ? `list size: ${progress.tabuListSize}` : undefined}
                    icon={<ListX className="h-5 w-5" />}
                    color="cyan"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Charts Section */}
          <Tabs defaultValue="cost" className="w-full">
            <TabsList className="grid w-full grid-cols-4 bg-muted/50 p-1">
              <TabsTrigger value="cost" className="data-[state=active]:bg-card gap-2">
                <BarChart3 className="h-4 w-4 hidden sm:block" />
                Cost Convergence
              </TabsTrigger>
              <TabsTrigger value="temperature" className="data-[state=active]:bg-card gap-2">
                <Flame className="h-4 w-4 hidden sm:block" />
                Temperature
              </TabsTrigger>
              <TabsTrigger value="violations" className="data-[state=active]:bg-card gap-2">
                <AlertTriangle className="h-4 w-4 hidden sm:block" />
                Violations
              </TabsTrigger>
              <TabsTrigger value="tabu" className="data-[state=active]:bg-card gap-2">
                <ListX className="h-4 w-4 hidden sm:block" />
                Tabu Search
              </TabsTrigger>
            </TabsList>

            <TabsContent value="cost" className="mt-4">
              <CostConvergenceChart
                data={chartData.map((d) => ({
                  iteration: d.iteration,
                  currentCost: d.currentCost,
                  bestCost: d.bestCost,
                }))}
                maxPoints={500}
                isLive={isRunning}
              />
            </TabsContent>

            <TabsContent value="temperature" className="mt-4">
              <TemperatureChart
                data={chartData.map((d) => ({
                  iteration: d.iteration,
                  temperature: d.temperature,
                  isReheating: d.isReheating,
                }))}
                maxPoints={500}
                isLive={isRunning}
              />
            </TabsContent>

            <TabsContent value="violations" className="mt-4">
              <ViolationsChart
                data={chartData.map((d) => ({
                  iteration: d.iteration,
                  hardViolations: d.hardViolations,
                  softViolations: d.softViolations,
                }))}
                maxPoints={500}
                isLive={isRunning}
              />
            </TabsContent>

            <TabsContent value="tabu" className="mt-4">
              <TabuListChart
                data={chartData.map((d) => ({
                  iteration: d.iteration,
                  tabuHits: d.tabuHits,
                  tabuListSize: d.tabuListSize,
                }))}
                maxPoints={500}
                isLive={isRunning}
              />
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </AuthenticatedLayout>
  );
}
