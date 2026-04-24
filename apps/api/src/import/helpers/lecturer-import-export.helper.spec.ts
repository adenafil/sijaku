import {
  createLecturerImportExportRow,
  formatDayForLecturerContract,
  formatPreferredTimeForLecturerContract,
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
      'Prefered_Time',
      'Research_Day',
      'Transit_Time',
      'Max_Daily_Periods',
      'Prefered_Room',
    ]);
  });

  it('formats database enum day names to english labels', () => {
    expect(formatDayForLecturerContract('MONDAY')).toBe('Monday');
    expect(formatDayForLecturerContract('FRIDAY')).toBe('Friday');
    expect(formatDayForLecturerContract('JUMAT')).toBe('Friday');
  });

  it('formats preferred times to the dosen contract shape', () => {
    expect(
      formatPreferredTimeForLecturerContract({
        day: 'MONDAY',
        startSlot: 1,
        endSlot: 11,
      }),
    ).toBe('07.30 - 16.20 Monday');

    expect(
      formatPreferredTimeForLecturerContract({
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
      transitTime: 15,
      maxDailyPeriods: 9,
      preferredRoom: 'CM-206',
      researchDays: [{ day: 'FRIDAY' }],
      preferredTimes: [{ day: 'MONDAY', startSlot: 1, endSlot: 12 }],
    });

    expect(Object.keys(row)).toEqual([...LECTURER_IMPORT_EXPORT_HEADERS]);
    expect(row).toEqual({
      Prodi: 'Informatika',
      Code: 'NGT',
      Name: 'Dr. Nama',
      Prefered_Time: '07.30 - 17.00 Monday',
      Research_Day: 'Friday',
      Transit_Time: 15,
      Max_Daily_Periods: 9,
      Prefered_Room: 'CM-206',
    });
  });

  it('keeps import aliases for official, legacy, and corrected preferred headers', () => {
    const aliases = getLecturerImportFieldAliases();

    expect(aliases.preferredTime).toEqual([
      'Prefered_Time',
      'Preferred_Time',
      'preferredTime',
      'preferred_time',
    ]);
    expect(aliases.preferredRoom).toEqual([
      'Prefered_Room',
      'Preferred_Room',
      'preferredRoom',
      'preferred_room',
    ]);
  });

  it('provides template rows aligned with the official sample contract', () => {
    expect(getLecturersTemplateRows()[0]).toEqual({
      Prodi: 'Informatika',
      Code: 'NGT',
      Name: 'Dr. Nama Lengkap',
      Prefered_Time: '07.30 - 17.00 Monday, 07.30 - 17.00 Tuesday',
      Research_Day: 'Friday',
      Transit_Time: 15,
      Max_Daily_Periods: 9,
      Prefered_Room: 'CM-206, CM-207, CM-Lab3',
    });
  });
});
