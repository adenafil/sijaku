import { ClassType, CourseJenis } from '@sijaku/database';

import { processCourseImport } from './course-import.processor';

function createPrismaMock() {
  return {
    $transaction: jest.fn((operations) => Promise.all(operations)),
    programStudi: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'prodi-1', name: 'Informatika', code: 'IF' }]),
    },
    lecturer: {
      findMany: jest.fn().mockResolvedValue([{ id: 'lecturer-1', code: 'D001' }]),
    },
    room: {
      findMany: jest.fn().mockResolvedValue([{ id: 'room-1', code: 'R101' }]),
    },
    course: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(({ data }) => Promise.resolve({ id: 'course-1', ...data })),
      update: jest.fn(({ data }) => Promise.resolve({ id: 'course-1', ...data })),
    },
    courseClass: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    courseLecturer: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    courseRoom: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

const validCourseRow = {
  prodi: 'Informatika',
  kelas: 'IF-1A, IF-1B',
  kodeMatakuliah: 'MK001',
  mataKuliah: 'Algoritma',
  sks: 3,
  jenis: 'wajib',
  peserta: 40,
  classType: 'pagi',
  lecturers: 'D001',
  rooms: 'R101',
};

describe('course import processor', () => {
  it('creates new courses and child rows', async () => {
    const prisma = createPrismaMock();

    const result = await processCourseImport([validCourseRow], false, prisma as any, 'version-1');

    expect(result.imported).toBe(1);
    expect(prisma.course.create).toHaveBeenCalledWith({
      data: {
        versionId: 'version-1',
        audienceSignature: 'if-1a::if-1b',
        kelas: 'IF-1A, IF-1B',
        code: 'MK001',
        name: 'Algoritma',
        sks: 3,
        jenis: CourseJenis.WAJIB,
        peserta: 40,
        classType: ClassType.PAGI,
        shouldOnTheLab: false,
      },
    });
    expect(prisma.courseClass.createMany).toHaveBeenCalledWith({
      data: [
        { courseId: 'course-1', prodiId: 'prodi-1', className: 'IF-1A', sortOrder: 1 },
        { courseId: 'course-1', prodiId: 'prodi-1', className: 'IF-1B', sortOrder: 2 },
      ],
      skipDuplicates: true,
    });
    expect(prisma.courseLecturer.createMany).toHaveBeenCalledWith({
      data: [
        {
          courseId: 'course-1',
          lecturerId: 'lecturer-1',
          position: 1,
        },
      ],
      skipDuplicates: true,
    });
    expect(prisma.courseRoom.createMany).toHaveBeenCalledWith({
      data: [{ courseId: 'course-1', roomId: 'room-1' }],
      skipDuplicates: true,
    });
  });

  it('skips existing courses when overwrite is false', async () => {
    const prisma = createPrismaMock();
    prisma.course.findMany.mockResolvedValue([
      { id: 'course-1', code: 'MK001', kelas: 'IF-1A, IF-1B', audienceSignature: 'if-1a::if-1b' },
    ]);

    const result = await processCourseImport([validCourseRow], false, prisma as any, 'version-1');

    expect(result.skipped).toBe(1);
    expect(prisma.course.create).not.toHaveBeenCalled();
    expect(prisma.course.update).not.toHaveBeenCalled();
  });

  it('updates existing courses and replaces child rows when overwrite is true', async () => {
    const prisma = createPrismaMock();
    prisma.course.findMany.mockResolvedValue([
      { id: 'course-1', code: 'MK001', kelas: 'IF-1A, IF-1B', audienceSignature: 'if-1a::if-1b' },
    ]);

    const result = await processCourseImport([validCourseRow], true, prisma as any, 'version-1');

    expect(result.updated).toBe(1);
    expect(prisma.course.update).toHaveBeenCalled();
    expect(prisma.courseClass.deleteMany).toHaveBeenCalledWith({
      where: { courseId: { in: ['course-1'] } },
    });
    expect(prisma.courseLecturer.deleteMany).toHaveBeenCalledWith({
      where: { courseId: { in: ['course-1'] } },
    });
    expect(prisma.courseRoom.deleteMany).toHaveBeenCalledWith({
      where: { courseId: { in: ['course-1'] } },
    });
  });

  it('records missing prodi, lecturer, or room as failed rows', async () => {
    const prisma = createPrismaMock();
    prisma.programStudi.findMany.mockResolvedValue([]);

    const missingProdi = await processCourseImport(
      [validCourseRow],
      false,
      prisma as any,
      'version-1',
    );
    expect(missingProdi.failed).toBe(1);
    expect(missingProdi.errors[0].message).toBe(
      'Program Studi not found: Informatika',
    );

    const missingLecturerPrisma = createPrismaMock();
    missingLecturerPrisma.lecturer.findMany.mockResolvedValue([]);
    const missingLecturer = await processCourseImport(
      [validCourseRow],
      false,
      missingLecturerPrisma as any,
      'version-1',
    );
    expect(missingLecturer.failed).toBe(1);
    expect(missingLecturer.errors[0].message).toBe('Lecturer not found: D001');

    const missingRoomPrisma = createPrismaMock();
    missingRoomPrisma.room.findMany.mockResolvedValue([]);
    const missingRoom = await processCourseImport(
      [validCourseRow],
      false,
      missingRoomPrisma as any,
      'version-1',
    );
    expect(missingRoom.failed).toBe(1);
    expect(missingRoom.errors[0].message).toBe('Room not found: R101');
  });

  it('rejects rows without lecturer assignments before touching course relations', async () => {
    const prisma = createPrismaMock();

    const result = await processCourseImport(
      [
        {
          ...validCourseRow,
          lecturers: '',
        },
      ],
      true,
      prisma as any,
      'version-1',
    );

    expect(result.failed).toBe(1);
    expect(result.errors[0].message).toBe(
      'At least one lecturer is required for course MK001 - IF-1A, IF-1B',
    );
    expect(prisma.course.create).not.toHaveBeenCalled();
    expect(prisma.course.update).not.toHaveBeenCalled();
    expect(prisma.courseLecturer.deleteMany).not.toHaveBeenCalled();
  });

  it('rejects duplicate lecturer codes in a row', async () => {
    const prisma = createPrismaMock();

    const result = await processCourseImport(
      [
        {
          ...validCourseRow,
          lecturers: 'D001, D001',
        },
      ],
      true,
      prisma as any,
      'version-1',
    );

    expect(result.failed).toBe(1);
    expect(result.errors[0].message).toBe(
      'Duplicate lecturer codes are not allowed for course MK001 - IF-1A, IF-1B',
    );
  });

  it('uses global program studi data even when the course import targets another version', async () => {
    const prisma = createPrismaMock();

    await processCourseImport([validCourseRow], false, prisma as any, 'different-version');

    expect(prisma.programStudi.findMany).toHaveBeenCalledWith();
  });
});
