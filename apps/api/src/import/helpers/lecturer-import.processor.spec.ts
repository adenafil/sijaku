import { processLecturerImport } from './lecturer-import.processor';

function createPrismaMock() {
  return {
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
    lecturerUnavailability: {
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
          unavailability: '07.30 - 08.20 Monday',
        },
      ],
      false,
      prisma as any,
      'version-1',
    );

    expect(result.imported).toBe(1);
    expect(prisma.lecturerUnavailability.createMany).toHaveBeenCalledWith({
      data: [
        {
          lecturerId: 'lecturer-1',
          day: 'MONDAY',
          startSlot: 1,
          endSlot: 1,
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
      'version-1',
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
      'version-1',
    );

    expect(result.updated).toBe(1);
    expect(prisma.lecturer.update).toHaveBeenCalled();
    expect(prisma.lecturerUnavailability.deleteMany).toHaveBeenCalledWith({
      where: { lecturerId: { in: ['lecturer-1'] } },
    });
  });

  it('records invalid or missing prodi as a failed row', async () => {
    const prisma = createPrismaMock();

    const result = await processLecturerImport(
      [{ code: 'D001', name: 'Lecturer 1', prodi: 'Unknown' }],
      false,
      prisma as any,
      'version-1',
    );

    expect(result.failed).toBe(1);
    expect(result.errors[0].message).toBe('Program Studi not found: Unknown');
    expect(prisma.lecturer.create).not.toHaveBeenCalled();
  });

  it('uses global program studi data even when importing into another version', async () => {
    const prisma = createPrismaMock();

    await processLecturerImport(
      [{ code: 'D001', name: 'Lecturer 1', prodi: 'Informatika' }],
      false,
      prisma as any,
      'different-version',
    );

    expect(prisma.programStudi.findMany).toHaveBeenCalledWith();
  });
});
