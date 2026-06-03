import type { RoomType } from '@sijaku/database';

import type { ExcelRow } from './import-internal.types';

export type PreparedRoomRow = {
  row: ExcelRow;
  rowNum: number;
  code: string;
  name: string;
  location: 'A' | 'B';
  type: RoomType;
  capacity: number;
};
