import {
  findLecturerConflicts,
  findProdiConflicts,
  findRoomConflicts,
} from './schedule-conflict.helper';

describe('schedule conflict helper', () => {
  it('maps lecturer conflicts to the existing ConflictDetail shape', () => {
    expect(
      findLecturerConflicts(
        [
          {
            startSlot: 1,
            duration: 2,
            course: { code: 'MK001', name: 'Algoritma', kelas: 'IF-1A' },
            room: { code: 'R1' },
          },
        ],
        2,
        3,
      ),
    ).toEqual([
      {
        type: 'LECTURER',
        description:
          'Lecturer has conflict with MK001 - Algoritma (IF-1A) in R1',
        conflictingEntry: expect.objectContaining({ startSlot: 1 }),
      },
    ]);
  });

  it('maps room conflicts to the existing ConflictDetail shape', () => {
    expect(
      findRoomConflicts(
        [
          {
            startSlot: 3,
            duration: 2,
            course: { code: 'MK002', name: 'Basis Data', kelas: 'IF-1B' },
            lecturer: { name: 'Dosen 1' },
          },
        ],
        2,
        3,
      ),
    ).toEqual([
      {
        type: 'ROOM',
        description:
          'Room has conflict with MK002 - Basis Data (IF-1B) taught by Dosen 1',
        conflictingEntry: expect.objectContaining({ startSlot: 3 }),
      },
    ]);
  });

  it('maps prodi conflicts and ignores non-overlapping candidates', () => {
    expect(
      findProdiConflicts(
        [
          {
            startSlot: 1,
            duration: 2,
            course: {
              code: 'MK003',
              name: 'Struktur Data',
              kelas: 'IF-1A',
              prodi: { name: 'Informatika' },
            },
          },
          {
            startSlot: 5,
            duration: 1,
            course: {
              code: 'MK004',
              name: 'Tidak Bentrok',
              kelas: 'IF-1A',
              prodi: { name: 'Informatika' },
            },
          },
        ],
        2,
        3,
      ),
    ).toEqual([
      {
        type: 'PRODI',
        description:
          'Prodi Informatika class IF-1A has conflict with MK003 - Struktur Data',
        conflictingEntry: expect.objectContaining({ startSlot: 1 }),
      },
    ]);
  });
});
