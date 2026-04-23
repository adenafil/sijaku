import { createFileRoute } from "@tanstack/react-router";

import { requireAuthBeforeLoad } from "@/lib/route-auth";
import { OptimizationMonitorPage } from "./-optimization-monitor-page";

export const Route = createFileRoute("/optimization/monitor/$id")({
  beforeLoad: ({ location }) => requireAuthBeforeLoad(location),
  component: OptimizationMonitorPage,
});
