import {
  buildOptimizationExportCsv,
  buildOptimizationExportFilename,
  buildOptimizationExportJson,
} from './optimization-result-export.helper';

describe('optimization result export helper', () => {
  const result = {
    id: 'opt-1',
    name: 'Run 1',
    createdAt: '2026-04-27T00:00:00.000Z',
    status: 'COMPLETED',
    algorithmType: 'TABU_SEARCH',
    history: [
      { iteration: 1, currentCost: 100, bestCost: 100 },
      {
        iteration: 2,
        currentCost: 80,
        bestCost: 75,
        hardViolations: 1,
        softViolations: 2,
      },
    ],
  };

  it('builds stable CSV headers and computes summary metrics from history', () => {
    const csv = buildOptimizationExportCsv([result]);

    expect(csv.split('\n')[0]).toBe(
      'ID,Name,Created At,Status,Algorithm,Final Cost,Initial Cost,Improvement %,Hard Violations,Soft Violations,Total Iterations,Total Reheats,Accepted Moves,Rejected Moves,Duration',
    );
    expect(csv.split('\n')[1]).toBe(
      'opt-1,Run 1,2026-04-27T00:00:00.000Z,COMPLETED,TABU_SEARCH,75,100,25,1,2,2,0,0,0,N/A',
    );
  });

  it('pretty prints JSON with two spaces', () => {
    expect(buildOptimizationExportJson([result])).toContain('\n  {');
  });

  it('builds filenames with the current date pattern', () => {
    expect(
      buildOptimizationExportFilename('csv', new Date('2026-04-27T00:00:00Z')),
    ).toBe('optimization-results-2026-04-27.csv');
  });
});
