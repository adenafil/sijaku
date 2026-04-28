import { Test, TestingModule } from '@nestjs/testing';
import { RoomsService } from './rooms.service';
import { NotFoundException, ConflictException } from '@nestjs/common';

jest.mock('@sijaku/database', () => ({
  ...jest.requireActual('@sijaku/database'),
  prisma: {
    room: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  },
}));

jest.mock('../import/helpers/excel.helper', () => ({
  generateExcelBuffer: jest.fn(() => Buffer.from('mock excel data')),
}));

import { prisma } from '@sijaku/database';
import { CreateRoomDto, UpdateRoomDto } from './dto/room.dto';

describe('RoomsService', () => {
  let service: RoomsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RoomsService],
    }).compile();

    service = module.get<RoomsService>(RoomsService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return an array of rooms with relations', async () => {
      const mockRooms = [
        {
          id: '1',
          code: 'R101',
          name: 'Room 101',
          type: 'THEORY',
          capacity: 40,
          courses: [],
        },
      ];
      (prisma.room.findMany as jest.Mock).mockResolvedValue(mockRooms);
      (prisma.room.count as jest.Mock).mockResolvedValue(mockRooms.length);

      const result = await service.findAll();

      expect(result.data).toEqual(mockRooms);
    });
  });

  describe('findOne', () => {
    it('should return a room by id', async () => {
      const mockRoom = {
        id: '1',
        code: 'R101',
        name: 'Room 101',
        type: 'THEORY',
        capacity: 40,
        courses: [],
      };
      (prisma.room.findUnique as jest.Mock).mockResolvedValue(mockRoom);

      const result = await service.findOne('1');

      expect(result).toEqual(mockRoom);
    });

    it('should throw NotFoundException when room not found', async () => {
      (prisma.room.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.findOne('999')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByCode', () => {
    it('should return a room by code', async () => {
      const mockRoom = {
        id: '1',
        code: 'R101',
        name: 'Room 101',
        type: 'THEORY',
        capacity: 40,
      };
      (prisma.room.findUnique as jest.Mock).mockResolvedValue(mockRoom);

      const result = await service.findByCode('R101');

      expect(result).toEqual(mockRoom);
    });
  });

  describe('findAvailable', () => {
    it('should return active rooms', async () => {
      const mockRooms = [
        { id: '1', code: 'R101', capacity: 40, isActive: true },
        { id: '2', code: 'R102', capacity: 30, isActive: true },
      ];
      (prisma.room.findMany as jest.Mock).mockResolvedValue(mockRooms);

      const result = await service.findAvailable();

      expect(result).toEqual(mockRooms);
      expect(prisma.room.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { isActive: true },
        }),
      );
    });

    it('should return active rooms with minimum capacity', async () => {
      const mockRooms = [
        { id: '1', code: 'R101', capacity: 50, isActive: true },
      ];
      (prisma.room.findMany as jest.Mock).mockResolvedValue(mockRooms);

      const result = await service.findAvailable(40);

      expect(result).toEqual(mockRooms);
      expect(prisma.room.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { isActive: true, capacity: { gte: 40 } },
        }),
      );
    });
  });

  describe('create', () => {
    it('should create a new room with default values', async () => {
      const createDto: CreateRoomDto = {
        code: 'R101',
        name: 'Room 101',
        capacity: 40,
      };
      const mockRoom = {
        id: '1',
        ...createDto,
        type: 'THEORY',
        isActive: true,
      };
      (prisma.room.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.room.create as jest.Mock).mockResolvedValue(mockRoom);

      const result = await service.create(createDto);

      expect(result).toEqual(mockRoom);
    });

    it('should throw ConflictException when room code already exists', async () => {
      const createDto: CreateRoomDto = {
        code: 'R101',
        name: 'Room 101',
        capacity: 40,
      };
      (prisma.room.findUnique as jest.Mock).mockResolvedValue({ id: '1' });

      await expect(service.create(createDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('update', () => {
    it('should update a room', async () => {
      const updateDto: UpdateRoomDto = { name: 'Room 101 Updated' };
      const existingRoom = { id: '1', code: 'R101', name: 'Room 101' };
      const updatedRoom = { ...existingRoom, ...updateDto };

      (prisma.room.findUnique as jest.Mock).mockResolvedValue(existingRoom);
      (prisma.room.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.room.update as jest.Mock).mockResolvedValue(updatedRoom);

      const result = await service.update('1', updateDto);

      expect(result).toEqual(updatedRoom);
    });
  });

  describe('toggleActive', () => {
    it('should toggle room active status', async () => {
      const mockRoom = { id: '1', code: 'R101', isActive: true };
      const toggledRoom = { ...mockRoom, isActive: false };

      (prisma.room.findUnique as jest.Mock).mockResolvedValue(mockRoom);
      (prisma.room.update as jest.Mock).mockResolvedValue(toggledRoom);

      const result = await service.toggleActive('1');

      expect(result.isActive).toBe(false);
    });
  });

  describe('bulkDelete', () => {
    it('should delete all requested rooms', async () => {
      (prisma.room.findUnique as jest.Mock).mockResolvedValue({
        id: '1',
        code: 'R101',
      });
      (prisma.room.delete as jest.Mock).mockResolvedValue({ id: '1' });

      const result = await service.bulkDelete(['1', '2']);

      expect(result.deleted).toBe(2);
      expect(result.failed).toBe(0);
    });

    it('should preserve partial success when some rooms are missing', async () => {
      (prisma.room.findUnique as jest.Mock)
        .mockResolvedValueOnce({ id: '1', code: 'R101' })
        .mockResolvedValueOnce(null);
      (prisma.room.delete as jest.Mock).mockResolvedValue({ id: '1' });

      const result = await service.bulkDelete(['1', 'missing']);

      expect(result.results).toEqual([
        { id: '1', success: true },
        { id: 'missing', success: false, message: 'Record not found' },
      ]);
    });

    it('should map foreign key failures to a safe message', async () => {
      (prisma.room.findUnique as jest.Mock).mockResolvedValue({
        id: '1',
        code: 'R101',
      });
      (prisma.room.delete as jest.Mock).mockRejectedValue({ code: 'P2003' });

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

  describe('exportToExcel', () => {
    it('should export rooms to Excel buffer', async () => {
      const mockRooms = [
        {
          id: '1',
          code: 'R101',
          name: 'Room 101',
          type: 'THEORY',
          capacity: 40,
          isActive: true,
          courses: [
            {
              course: {
                code: 'CS101',
                name: 'Computer Science',
              },
            },
          ],
        },
        {
          id: '2',
          code: 'R102',
          name: 'Room 102',
          type: 'LAB_MULTIMEDIA',
          capacity: 30,
          isActive: false,
          courses: [],
        },
      ];

      (prisma.room.findMany as jest.Mock).mockResolvedValue(mockRooms);
      (prisma.room.count as jest.Mock).mockResolvedValue(mockRooms.length);

      const buffer = await service.exportToExcel();

      expect(buffer).toBeInstanceOf(Buffer);
      expect(prisma.room.findMany).toHaveBeenCalled();
    });
  });
});
