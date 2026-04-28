import { Test, TestingModule } from '@nestjs/testing';
import { LecturersService } from './lecturers.service';
import { NotFoundException } from '@nestjs/common';

jest.mock('@sijaku/database', () => ({
  ...jest.requireActual('@sijaku/database'),
  prisma: {
    lecturer: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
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
          researchDays: [],
          preferredTimes: [],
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
            researchDays: true,
            preferredTimes: true,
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
      (prisma.lecturer.findUnique as jest.Mock).mockResolvedValue(mockLecturer);

      const result = await service.findOne('1');

      expect(result).toEqual(mockLecturer);
    });

    it('should throw NotFoundException when lecturer not found', async () => {
      (prisma.lecturer.findUnique as jest.Mock).mockResolvedValue(null);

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
        transitTime: 0,
        maxDailyPeriods: 8,
        prodi: { id: '1', name: 'Sistem Informasi' },
      };
      (prisma.lecturer.create as jest.Mock).mockResolvedValue(mockLecturer);

      const result = await service.create(createDto);

      expect(result).toEqual(mockLecturer);
      expect(prisma.lecturer.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            ...createDto,
            transitTime: 0,
            maxDailyPeriods: 8,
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

      (prisma.lecturer.findUnique as jest.Mock).mockResolvedValue(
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
      (prisma.lecturer.findUnique as jest.Mock).mockResolvedValue(mockLecturer);
      (prisma.lecturer.delete as jest.Mock).mockResolvedValue(mockLecturer);

      await service.remove('1');

      expect(prisma.lecturer.delete).toHaveBeenCalledWith({
        where: { id: '1' },
      });
    });
  });

  describe('bulkDelete', () => {
    it('should delete all requested lecturers', async () => {
      (prisma.lecturer.findUnique as jest.Mock).mockResolvedValue({
        id: '1',
        code: 'D001',
      });
      (prisma.lecturer.delete as jest.Mock).mockResolvedValue({ id: '1' });

      const result = await service.bulkDelete(['1', '2']);

      expect(result.deleted).toBe(2);
      expect(result.failed).toBe(0);
    });

    it('should preserve partial success when some lecturers are missing', async () => {
      (prisma.lecturer.findUnique as jest.Mock)
        .mockResolvedValueOnce({ id: '1', code: 'D001' })
        .mockResolvedValueOnce(null);
      (prisma.lecturer.delete as jest.Mock).mockResolvedValue({ id: '1' });

      const result = await service.bulkDelete(['1', 'missing']);

      expect(result.results).toEqual([
        { id: '1', success: true },
        { id: 'missing', success: false, message: 'Record not found' },
      ]);
    });

    it('should map foreign key failures to a safe message', async () => {
      (prisma.lecturer.findUnique as jest.Mock).mockResolvedValue({
        id: '1',
        code: 'D001',
      });
      (prisma.lecturer.delete as jest.Mock).mockRejectedValue({ code: 'P2003' });

      const result = await service.bulkDelete(['1']);

      expect(result.results).toEqual([
        {
          id: '1',
          success: false,
          message: 'Record is still referenced by related data',
        },
      ]);
    });
  });
});
