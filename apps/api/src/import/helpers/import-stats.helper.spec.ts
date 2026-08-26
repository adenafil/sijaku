import {
  chunkArray,
  createEmptyStats,
  pushImportError,
  pushSkippedImport,
} from './import-stats.helper';

describe('import stats helper', () => {
  it('creates empty import stats', () => {
    expect(createEmptyStats(3)).toEqual({
      totalRows: 3,
      imported: 0,
      updated: 0,
      failed: 0,
      skipped: 0,
      errors: [],
    });
  });

  it('pushes failed rows into shared errors list', () => {
    const stats = createEmptyStats(1);

    pushImportError(stats, 2, 'bad row', { code: 'MK001' });

    expect(stats.failed).toBe(1);
    expect(stats.errors).toEqual([
      {
        row: 2,
        type: 'failed',
        message: 'bad row',
        data: { code: 'MK001' },
      },
    ]);
  });

  it('pushes skipped rows into shared errors list without failing them', () => {
    const stats = createEmptyStats(1);

    pushSkippedImport(stats, 2, 'already exists');

    expect(stats.failed).toBe(0);
    expect(stats.skipped).toBe(1);
    expect(stats.errors).toEqual([
      { row: 2, type: 'skipped', message: 'already exists' },
    ]);
  });

  it('chunks arrays by requested size', () => {
    expect(chunkArray([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});
