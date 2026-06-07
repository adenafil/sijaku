import { Test, TestingModule } from '@nestjs/testing';
import { LecturersService } from './lecturers.service';
import { NotFoundException } from '@nestjs/common';

jest.mock('@sijaku/database', () => ({
  ...jest.requireActual('@sijaku/database'),
  prisma: {
    lecturer: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    courseLecturer: {
      findMany: jest.fn(),
    },
  },
}));

import { prisma } from '@sijaku/database';

describe('LecturersService', () => {
  let service: LecturersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [LecturersService],
    }).compile();

    service = module.get<LecturersService>(LecturersService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return an array of lecturers with relations', async () => {
      const mockLecturers = [
        {
          id: '1',
          code: 'D001',
          name: 'Dr. John Doe',
          prodi: { id: '1', name: 'Sistem Informasi' },
          courses: [],
          unavailabilities: [],
        },
      ];
      (prisma.lecturer.findMany as jest.Mock).mockResolvedValue(mockLecturers);
      (prisma.lecturer.count as jest.Mock).mockResolvedValue(mockLecturers.length);

      const result = await service.findAll();

      expect(result.data).toEqual(mockLecturers);
      expect(prisma.lecturer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            prodi: true,
            courses: expect.any(Object),
            unavailabilities: true,
          }),
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return a lecturer by id', async () => {
      const mockLecturer = {
        id: '1',
        code: 'D001',
        name: 'Dr. John Doe',
        prodi: { id: '1', name: 'Sistem Informasi' },
      };
      (prisma.lecturer.findFirst as jest.Mock).mockResolvedValue(mockLecturer);

      const result = await service.findOne('1');

      expect(result).toEqual(mockLecturer);
    });

    it('should throw NotFoundException when lecturer not found', async () => {
      (prisma.lecturer.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(service.findOne('999')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should create a new lecturer with default values', async () => {
      const createDto = {
        code: 'D001',
        name: 'Dr. John Doe',
        prodiId: '1',
      };
      const mockLecturer = {
        id: '1',
        ...createDto,
        prodi: { id: '1', name: 'Sistem Informasi' },
      };
      (prisma.lecturer.create as jest.Mock).mockResolvedValue(mockLecturer);

      const result = await service.create(createDto);

      expect(result).toEqual(mockLecturer);
      expect(prisma.lecturer.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            ...createDto,
            versionId: 'version-default',
          }),
        }),
      );
    });
  });

  describe('update', () => {
    it('should update a lecturer', async () => {
      const updateDto = { name: 'Dr. Jane Doe' };
      const existingLecturer = { id: '1', code: 'D001', name: 'Dr. John Doe' };
      const updatedLecturer = { ...existingLecturer, ...updateDto };

      (prisma.lecturer.findFirst as jest.Mock).mockResolvedValue(
        existingLecturer,
      );
      (prisma.lecturer.update as jest.Mock).mockResolvedValue(updatedLecturer);

      const result = await service.update('1', updateDto);

      expect(result).toEqual(updatedLecturer);
    });
  });

  describe('remove', () => {
    it('should delete a lecturer', async () => {
      const mockLecturer = { id: '1', code: 'D001', name: 'Dr. John Doe' };
      (prisma.lecturer.findFirst as jest.Mock).mockResolvedValue(mockLecturer);
      (prisma.lecturer.delete as jest.Mock).mockResolvedValue(mockLecturer);

      await service.remove('1');

      expect(prisma.lecturer.delete).toHaveBeenCalledWith({
        where: { id: '1' },
      });
    });
  });

  describe('bulkDelete', () => {
    it('should delete all requested lecturers', async () => {
      (prisma.lecturer.deleteMany as jest.Mock).mockResolvedValue({ count: 2 });

      const result = await service.bulkDelete(['1', '2']);

      expect(result).toEqual({ count: 2 });
      expect(prisma.lecturer.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: ['1', '2'] }, versionId: 'version-default' },
      });
    });
  });

  describe('getCourses', () => {
    it('should return lecturer courses with position', async () => {
      (prisma.lecturer.findFirst as jest.Mock).mockResolvedValue({
        id: '1',
        code: 'D001',
        name: 'Dr. John Doe',
      });
      (prisma.courseLecturer.findMany as jest.Mock).mockResolvedValue([
        {
          position: 2,
          course: {
            id: 'course-1',
            code: 'IF101',
            name: 'Algoritma',
            kelas: 'IF-1A',
            prodi: { id: 'prodi-1', name: 'Informatika' },
          },
        },
      ]);

      const result = await service.getCourses('1');

      expect(prisma.courseLecturer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { position: 'asc' } }),
      );
      expect(result).toEqual([
        expect.objectContaining({
          id: 'course-1',
          position: 2,
        }),
      ]);
    });
  });
});
