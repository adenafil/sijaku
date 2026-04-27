type ExportHistoryPoint = {
  iteration?: number;
  currentCost?: number;
  bestCost?: number;
  hardViolations?: number | null;
  softViolations?: number | null;
  accepted?: boolean;
};

type OptimizationExportResult = {
  id: string;
  name: string;
  createdAt: unknown;
  status: string;
  algorithmType: string;
  history?: ExportHistoryPoint[];
};

const CSV_HEADERS = [
  'ID',
  'Name',
  'Created At',
  'Status',
  'Algorithm',
  'Final Cost',
  'Initial Cost',
  'Improvement %',
  'Hard Violations',
  'Soft Violations',
  'Total Iterations',
  'Total Reheats',
  'Accepted Moves',
  'Rejected Moves',
  'Duration',
];

export function buildOptimizationExportJson(
  results: OptimizationExportResult[],
): string {
  return JSON.stringify(results, null, 2);
}

export function buildOptimizationExportCsv(
  results: OptimizationExportResult[],
): string {
  const rows = results.map((result) => {
    const history = result.history || [];
    const firstPoint = history[0];
    const lastPoint = history[history.length - 1];

    const finalCost = lastPoint?.bestCost ?? lastPoint?.currentCost ?? 0;
    const initialCost = firstPoint?.bestCost ?? firstPoint?.currentCost ?? 0;
    const improvement =
      initialCost > 0 ? ((initialCost - finalCost) / initialCost) * 100 : 0;
    const hardViolations = lastPoint?.hardViolations ?? 0;
    const softViolations = lastPoint?.softViolations ?? 0;
    const totalIterations = lastPoint?.iteration ?? 0;
    const acceptedMoves = history.filter((point) => point.accepted === true).length;
    const rejectedMoves = history.filter((point) => point.accepted === false).length;
    const duration = 'N/A';
    const totalReheats = 0;

    return [
      result.id,
      result.name,
      result.createdAt,
      result.status,
      result.algorithmType,
      finalCost,
      initialCost,
      improvement,
      hardViolations,
      softViolations,
      totalIterations,
      totalReheats,
      acceptedMoves,
      rejectedMoves,
      duration,
    ];
  });

  return [CSV_HEADERS, ...rows].map((row) => row.join(',')).join('\n');
}

export function buildOptimizationExportFilename(
  format: 'csv' | 'json',
  date: Date = new Date(),
): string {
  return `optimization-results-${date.toISOString().split('T')[0]}.${format}`;
}
