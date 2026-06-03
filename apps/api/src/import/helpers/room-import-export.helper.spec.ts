import {
  ROOM_IMPORT_EXPORT_HEADERS,
  createRoomImportExportRow,
  formatRoomTypeForExport,
  parseRoomLocationContract,
  getRoomsTemplateRows,
  parseRoomTypeContract,
} from './room-import-export.helper';

describe('room-import-export helper', () => {
  it('formats room types using the official import/export contract', () => {
    expect(formatRoomTypeForExport('THEORY')).toBe('theory');
    expect(formatRoomTypeForExport('LAB_MULTIMEDIA')).toBe(
      'Lab Multimedia',
    );
  });

  it('parses official and legacy room type aliases', () => {
    expect(parseRoomTypeContract('theory')).toBe('THEORY');
    expect(parseRoomTypeContract('Lab Multimedia')).toBe('LAB_MULTIMEDIA');
    expect(parseRoomTypeContract('lab_multimedia')).toBe('LAB_MULTIMEDIA');
  });

  it('parses room location contract values', () => {
    expect(parseRoomLocationContract('A')).toBe('A');
    expect(parseRoomLocationContract(' b ')).toBe('B');
    expect(parseRoomLocationContract(undefined)).toBe('B');
  });

  it('creates rows with the official header order', () => {
    const row = createRoomImportExportRow({
      code: 'CM-101',
      name: 'Cendekia Merdeka 101',
      type: 'THEORY',
      capacity: 40,
      location: 'B',
    });

    expect(Object.keys(row)).toEqual([...ROOM_IMPORT_EXPORT_HEADERS]);
    expect(row).toEqual({
      Code: 'CM-101',
      Name: 'Cendekia Merdeka 101',
      Type: 'theory',
      Capacity: 40,
      Location: 'B',
    });
  });

  it('provides template rows that match the official contract', () => {
    const rows = getRoomsTemplateRows();

    expect(rows).toEqual([
      {
        Code: 'CM-101',
        Name: 'Cendekia Merdeka 101',
        Type: 'theory',
        Capacity: 40,
        Location: 'B',
      },
      {
        Code: 'Lab-1',
        Name: 'Laboratorium Multimedia 1',
        Type: 'Lab Multimedia',
        Capacity: 30,
        Location: 'A',
      },
    ]);
  });
});
