import { Test, TestingModule } from '@nestjs/testing';
import { RoomsController } from './rooms.controller';
import { RoomsService } from './rooms.service';
import { CreateRoomDto, UpdateRoomDto } from './dto/room.dto';

describe('RoomsController', () => {
  let controller: RoomsController;
  let service: RoomsService;

  const mockRoomsService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    findByCode: jest.fn(),
    findByType: jest.fn(),
    findAvailable: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    bulkDelete: jest.fn(),
    toggleActive: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RoomsController],
      providers: [
        {
          provide: RoomsService,
          useValue: mockRoomsService,
        },
      ],
    }).compile();

    controller = module.get<RoomsController>(RoomsController);
    service = module.get<RoomsService>(RoomsService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should return an array of rooms', async () => {
      const mockRooms = [{ id: '1', code: 'R101', name: 'Room 101' }];
      mockRoomsService.findAll.mockResolvedValue(mockRooms);

      const result = await controller.findAll({});

      expect(result).toEqual(mockRooms);
    });
  });

  describe('findAvailable', () => {
    it('should return available rooms', async () => {
      const mockRooms = [{ id: '1', code: 'R101', capacity: 40 }];
      mockRoomsService.findAvailable.mockResolvedValue(mockRooms);

      const result = await controller.findAvailable('30');

      expect(result).toEqual(mockRooms);
      expect(service.findAvailable).toHaveBeenCalledWith(30);
    });
  });

  describe('findByType', () => {
    it('should return rooms by type', async () => {
      const mockRooms = [{ id: '1', code: 'R101', type: 'THEORY' }];
      mockRoomsService.findByType.mockResolvedValue(mockRooms);

      const result = await controller.findByType('THEORY');

      expect(result).toEqual(mockRooms);
    });
  });

  describe('findOne', () => {
    it('should return a room by id', async () => {
      const mockRoom = { id: '1', code: 'R101', name: 'Room 101' };
      mockRoomsService.findOne.mockResolvedValue(mockRoom);

      const result = await controller.findOne('1');

      expect(result).toEqual(mockRoom);
    });
  });

  describe('findByCode', () => {
    it('should return a room by code', async () => {
      const mockRoom = { id: '1', code: 'R101', name: 'Room 101' };
      mockRoomsService.findByCode.mockResolvedValue(mockRoom);

      const result = await controller.findByCode('R101');

      expect(result).toEqual(mockRoom);
    });
  });

  describe('create', () => {
    it('should create a new room', async () => {
      const createDto: CreateRoomDto = {
        code: 'R101',
        name: 'Room 101',
        capacity: 40,
      };
      const mockRoom = { id: '1', ...createDto };
      mockRoomsService.create.mockResolvedValue(mockRoom);

      const result = await controller.create(createDto);

      expect(result).toEqual(mockRoom);
    });
  });

  describe('update', () => {
    it('should update a room', async () => {
      const updateDto: UpdateRoomDto = { name: 'Room 101 Updated' };
      const mockRoom = { id: '1', code: 'R101', name: 'Room 101 Updated' };
      mockRoomsService.update.mockResolvedValue(mockRoom);

      const result = await controller.update('1', updateDto);

      expect(result).toEqual(mockRoom);
    });
  });

  describe('remove', () => {
    it('should delete a room', async () => {
      mockRoomsService.remove.mockResolvedValue(undefined);

      await controller.remove('1');

      expect(service.remove).toHaveBeenCalledWith('1');
    });
  });

  describe('bulkDelete', () => {
    it('should bulk delete rooms with deduplicated ids', async () => {
      const mockResult = {
        requested: 2,
        processed: 2,
        deleted: 2,
        failed: 0,
        results: [
          { id: '1', success: true },
          { id: '2', success: true },
        ],
      };
      mockRoomsService.bulkDelete.mockResolvedValue(mockResult);

      const result = await controller.bulkDelete({ ids: ['1', '2', '1'] });

      expect(result).toEqual(mockResult);
      expect(service.bulkDelete).toHaveBeenCalledWith(['1', '2']);
    });
  });

  describe('toggleActive', () => {
    it('should toggle room active status', async () => {
      const mockRoom = { id: '1', code: 'R101', isActive: false };
      mockRoomsService.toggleActive.mockResolvedValue(mockRoom);

      const result = await controller.toggleActive('1');

      expect(result).toEqual(mockRoom);
    });
  });
});
