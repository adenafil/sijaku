import { DayOfWeek, PreferenceLevel } from '@sijaku/database';

import { processLecturerImport } from './lecturer-import.processor';

function createPrismaMock() {
  return {
    $transaction: jest.fn((operations) => Promise.all(operations)),
    programStudi: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'prodi-1', name: 'Informatika', code: 'IF' }]),
    },
    lecturer: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(({ data }) =>
        Promise.resolve({ id: 'lecturer-1', ...data }),
      ),
      update: jest.fn(({ data }) =>
        Promise.resolve({ id: 'lecturer-1', ...data }),
      ),
    },
    lecturerResearchDay: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    lecturerPreferredTime: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

describe('lecturer import processor', () => {
  it('creates lecturers with research day and preferred time rows', async () => {
    const prisma = createPrismaMock();

    const result = await processLecturerImport(
      [
        {
          code: 'D001',
          name: 'Lecturer 1',
          prodi: 'Informatika',
          researchDay: 'Senin',
          preferredTime: '07.30 - 08.20 Senin',
        },
      ],
      false,
      prisma as any,
    );

    expect(result.imported).toBe(1);
    expect(prisma.lecturerResearchDay.createMany).toHaveBeenCalledWith({
      data: [{ lecturerId: 'lecturer-1', day: DayOfWeek.MONDAY }],
      skipDuplicates: true,
    });
    expect(prisma.lecturerPreferredTime.createMany).toHaveBeenCalledWith({
      data: [
        {
          lecturerId: 'lecturer-1',
          day: DayOfWeek.MONDAY,
          startSlot: 1,
          endSlot: 1,
          preferenceLevel: PreferenceLevel.HIGH,
        },
      ],
      skipDuplicates: true,
    });
  });

  it('skips existing lecturers when overwrite is false', async () => {
    const prisma = createPrismaMock();
    prisma.lecturer.findMany.mockResolvedValue([{ id: 'lecturer-1', code: 'D001' }]);

    const result = await processLecturerImport(
      [{ code: 'D001', name: 'Lecturer 1', prodi: 'Informatika' }],
      false,
      prisma as any,
    );

    expect(result.skipped).toBe(1);
    expect(prisma.lecturer.update).not.toHaveBeenCalled();
  });

  it('updates existing lecturers and replaces preference rows', async () => {
    const prisma = createPrismaMock();
    prisma.lecturer.findMany.mockResolvedValue([{ id: 'lecturer-1', code: 'D001' }]);

    const result = await processLecturerImport(
      [{ code: 'D001', name: 'Updated Lecturer', prodi: 'Informatika' }],
      true,
      prisma as any,
    );

    expect(result.updated).toBe(1);
    expect(prisma.lecturer.update).toHaveBeenCalled();
    expect(prisma.lecturerResearchDay.deleteMany).toHaveBeenCalledWith({
      where: { lecturerId: { in: ['lecturer-1'] } },
    });
    expect(prisma.lecturerPreferredTime.deleteMany).toHaveBeenCalledWith({
      where: { lecturerId: { in: ['lecturer-1'] } },
    });
  });

  it('records invalid or missing prodi as a failed row', async () => {
    const prisma = createPrismaMock();

    const result = await processLecturerImport(
      [{ code: 'D001', name: 'Lecturer 1', prodi: 'Unknown' }],
      false,
      prisma as any,
    );

    expect(result.failed).toBe(1);
    expect(result.errors[0].message).toBe('Program Studi not found: Unknown');
    expect(prisma.lecturer.create).not.toHaveBeenCalled();
  });
});
