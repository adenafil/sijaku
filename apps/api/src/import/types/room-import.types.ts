import type { RoomType } from '@prisma/client';

import type { ExcelRow } from './import-internal.types';

export type PreparedRoomRow = {
  row: ExcelRow;
  rowNum: number;
  code: string;
  name: string;
  type: RoomType;
  capacity: number;
};
