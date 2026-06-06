import type { DayOfWeek } from '@sijaku/database';

import type { ExcelRow } from './import-internal.types';

export type PreparedLecturerRow = {
  row: ExcelRow;
  rowNum: number;
  code: string;
  name: string;
  prodiId: string;
  unavailabilities: Array<{
    day: DayOfWeek;
    startSlot: number;
    endSlot: number;
  }>;
};
