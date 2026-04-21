import { describe, expect, test } from 'bun:test';
import { generateInitialSolution } from '../../../utils/initial-solution.js';
import type { TimetableInput } from '../../../types/index.js';

function createInput(roomsValue: string): TimetableInput {
  return {
    rooms: [
      { Code: 'R101', Name: 'Room 101', Type: 'theory', Capacity: 60 },
      { Code: 'R102', Name: 'Room 102', Type: 'theory', Capacity: 60 },
    ],
    lecturers: [
      {
        'Prodi Code': 'IF',
        Code: 'DSN01',
        Name: 'Lecturer 1',
        Prefered_Time: '',
        Research_Day: '',
        Transit_Time: 0,
        Max_Daily_Periods: 8,
        Prefered_Room: '',
      },
    ],
    classes: [
      {
        Prodi: 'INFORMATIKA',
        Kelas: 'IF-1A',
        Kode_Matakuliah: 'IF101',
        Mata_Kuliah: 'Algoritma',
        SKS: 2,
        Jenis: 'WAJIB',
        Peserta: 30,
        Kode_Dosen1: 'DSN01',
        Kode_Dosen2: '',
        Kode_Dosen_Prodi_Lain1: '',
        Kode_Dosen_Prodi_Lain2: '',
        Class_Type: 'pagi',
        should_on_the_lab: 'no',
        rooms: roomsValue,
      },
    ],
  };
}

describe('generateInitialSolution room whitelist', () => {
  test('places class in preferred whitelist room when available', () => {
    const result = generateInitialSolution(createInput('R102'), {
      randomize: false,
      seed: 42,
    });

    expect(result.schedule).toHaveLength(1);
    expect(result.schedule[0]?.room).toBe('R102');
    expect(result.schedule[0]?.allowedRooms).toEqual(['R102']);
  });

  test('falls back to non-whitelist room when preferred room is not feasible', () => {
    const result = generateInitialSolution(createInput('R999'), {
      randomize: false,
      seed: 42,
    });

    expect(result.schedule).toHaveLength(1);
    expect(result.schedule[0]?.room).toBe('R101');
    expect(result.schedule[0]?.allowedRooms).toEqual(['R999']);
  });
});
