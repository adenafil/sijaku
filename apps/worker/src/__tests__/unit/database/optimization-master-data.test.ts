import { describe, expect, test } from 'bun:test';
import {
  buildOptimizationMasterDataUnavailableMessage,
  hasOptimizationMasterData,
  summarizeOptimizationMasterData,
} from '../../../database/optimization-master-data.js';

describe('optimization master data helpers', () => {
  test('summarizes parent and relation counts from optimization payload', () => {
    const summary = summarizeOptimizationMasterData({
      courses: [
        { lecturers: [{ id: 'l1' }], rooms: [{ id: 'r1' }, { id: 'r2' }] },
        { lecturers: [{ id: 'l2' }, { id: 'l3' }], rooms: [] },
      ],
      lecturers: [{ id: 'l1' }, { id: 'l2' }, { id: 'l3' }],
      rooms: [{ id: 'r1' }, { id: 'r2' }],
    });

    expect(summary).toEqual({
      courses: 2,
      lecturers: 3,
      rooms: 2,
      courseLecturers: 3,
      courseRooms: 2,
    });
    expect(hasOptimizationMasterData(summary)).toBe(true);
  });

  test('builds explicit failure messages when core master data is missing', () => {
    const summary = {
      courses: 0,
      lecturers: 0,
      rooms: 0,
      courseLecturers: 0,
      courseRooms: 0,
    };

    expect(hasOptimizationMasterData(summary)).toBe(false);
    expect(buildOptimizationMasterDataUnavailableMessage(summary)).toBe(
      'Master data unavailable for optimization: courses=0, lecturers=0, rooms=0, courseLecturers=0, courseRooms=0',
    );
  });
});
