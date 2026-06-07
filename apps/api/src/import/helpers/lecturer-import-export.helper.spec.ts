import {
  createLecturerImportExportRow,
  formatDayForLecturerContract,
  formatUnavailabilityForLecturerContract,
  getLecturerImportFieldAliases,
  getLecturersTemplateRows,
  LECTURER_IMPORT_EXPORT_HEADERS,
} from './lecturer-import-export.helper';

describe('lecturer-import-export helper', () => {
  it('uses the official lecturer header order', () => {
    expect(LECTURER_IMPORT_EXPORT_HEADERS).toEqual([
      'Prodi',
      'Code',
      'Name',
      'Unavailability',
    ]);
  });

  it('formats database enum day names to english labels', () => {
    expect(formatDayForLecturerContract('MONDAY')).toBe('Monday');
    expect(formatDayForLecturerContract('FRIDAY')).toBe('Friday');
    expect(formatDayForLecturerContract('JUMAT')).toBe('Friday');
  });

  it('formats unavailability ranges to the dosen contract shape', () => {
    expect(
      formatUnavailabilityForLecturerContract({
        day: 'MONDAY',
        startSlot: 1,
        endSlot: 11,
      }),
    ).toBe('07.30 - 16.20 Monday');

    expect(
      formatUnavailabilityForLecturerContract({
        day: 'THURSDAY',
        startSlot: 15,
        endSlot: 17,
      }),
    ).toBe('18.30 - 21.00 Thursday');
  });

  it('creates rows with the official contract fields only', () => {
    const row = createLecturerImportExportRow({
      prodi: { name: 'Informatika' },
      code: 'NGT',
      name: 'Dr. Nama',
      unavailabilities: [{ day: 'MONDAY', startSlot: 1, endSlot: 12 }],
    });

    expect(Object.keys(row)).toEqual([...LECTURER_IMPORT_EXPORT_HEADERS]);
    expect(row).toEqual({
      Prodi: 'Informatika',
      Code: 'NGT',
      Name: 'Dr. Nama',
      Unavailability: '07.30 - 17.00 Monday',
    });
  });

  it('keeps import aliases for the unavailability contract field', () => {
    const aliases = getLecturerImportFieldAliases();

    expect(aliases.unavailability).toEqual([
      'Unavailability',
      'unavailability',
    ]);
  });

  it('provides template rows aligned with the official sample contract', () => {
    expect(getLecturersTemplateRows()[0]).toEqual({
      Prodi: 'Magister Manajemen',
      Code: 'RPA',
      Name: 'Dr. Contoh Dosen',
      Unavailability:
        '18.30 - 21.00 Thursday, 18.30 - 21.00 Friday, 07.30 - 16.20 Saturday',
    });
  });
});
