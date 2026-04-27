import type { DayOfWeek, PreferenceLevel } from '@prisma/client';

import type { ExcelRow } from './import-internal.types';

export type PreparedLecturerRow = {
  row: ExcelRow;
  rowNum: number;
  code: string;
  name: string;
  prodiId: string;
  transitTime: number;
  maxDailyPeriods: number;
  preferredRoom: string | null;
  researchDays: Array<{ day: DayOfWeek }>;
  preferredTimes: Array<{
    day: DayOfWeek;
    startSlot: number;
    endSlot: number;
    preferenceLevel: PreferenceLevel;
  }>;
};
