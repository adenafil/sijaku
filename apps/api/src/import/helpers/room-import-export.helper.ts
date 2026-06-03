import { RoomType } from '@sijaku/database';

export type RoomLocation = 'A' | 'B';

export const ROOM_IMPORT_EXPORT_HEADERS = [
  'Code',
  'Name',
  'Type',
  'Capacity',
  'Location',
] as const;

export type RoomImportExportRow = {
  Code: string;
  Name: string;
  Type: 'theory' | 'Lab Multimedia';
  Capacity: number;
  Location: RoomLocation;
};

const ROOM_TYPE_IMPORT_ALIASES: Record<string, RoomType> = {
  theory: 'THEORY',
  lab_multimedia: 'LAB_MULTIMEDIA',
  'lab multimedia': 'LAB_MULTIMEDIA',
  lab: 'LAB_MULTIMEDIA',
  laboratory: 'LAB_MULTIMEDIA',
};

/**
 * Parses the room type from the import format to the internal contract format.
 * @param type from the Excel file, it's expected to be something like "theory", "lab multimedia", etc.
 * @returns The normalized room type, but if it doesn't match known types, we fallback to 'THEORY'.
 * 
 * @example
 * parseRoomTypeContract('theory') // returns 'THEORY'
 * parseRoomTypeContract('Lab Multimedia') // returns 'LAB_MULTIMEDIA'
 * parseRoomTypeContract('lab') // returns 'LAB_MULTIMEDIA'
 * parseRoomTypeContract('unknown') // returns 'THEORY' (default)
 */
export function parseRoomTypeContract(type: unknown): RoomType {
  const normalized = String(type ?? '').toLowerCase().trim();

  return ROOM_TYPE_IMPORT_ALIASES[normalized] || 'THEORY';
}

export function formatRoomTypeForExport(
  type: RoomType | string,
): RoomImportExportRow['Type'] {
  return type === 'LAB_MULTIMEDIA' ? 'Lab Multimedia' : 'theory';
}

export function parseRoomLocationContract(location: unknown): RoomLocation {
  return String(location ?? '').trim().toUpperCase() === 'A' ? 'A' : 'B';
}

export function createRoomImportExportRow(room: {
  code: string;
  name: string;
  type: RoomType | string;
  capacity: number;
  location: RoomLocation | string;
}): RoomImportExportRow {
  return {
    Code: room.code,
    Name: room.name,
    Type: formatRoomTypeForExport(room.type),
    Capacity: room.capacity,
    Location: parseRoomLocationContract(room.location),
  };
}

export function getRoomsTemplateRows(): RoomImportExportRow[] {
  return [
    createRoomImportExportRow({
      code: 'CM-101',
      name: 'Cendekia Merdeka 101',
      type: 'THEORY',
      capacity: 40,
      location: 'B',
    }),
    createRoomImportExportRow({
      code: 'Lab-1',
      name: 'Laboratorium Multimedia 1',
      type: 'LAB_MULTIMEDIA',
      capacity: 30,
      location: 'A',
    }),
  ];
}
