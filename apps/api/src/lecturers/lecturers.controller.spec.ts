jest.mock('@sijaku/database', () => ({
  DayOfWeek: {
    MONDAY: 'MONDAY',
    TUESDAY: 'TUESDAY',
    WEDNESDAY: 'WEDNESDAY',
    THURSDAY: 'THURSDAY',
    FRIDAY: 'FRIDAY',
    SATURDAY: 'SATURDAY',
    SUNDAY: 'SUNDAY',
  },
  SemesterType: {
    GANJIL: 'GANJIL',
    GENAP: 'GENAP',
  },
}));

import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { LecturersController } from './lecturers.controller';
import { LecturersService } from './lecturers.service';
import {
  CreateLecturerDto,
  UpdateLecturerDto,
  BulkDeleteDto,
} from './dto/lecturer.dto';

describe('LecturersController', () => {
  let controller: LecturersController;
  let service: LecturersService;

  const mockLecturersService = {
    findAll: jest.fn(),
    findAllNoPagination: jest.fn(),
    findOne: jest.fn(),
    findByCode: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    bulkDelete: jest.fn(),
    getCourses: jest.fn(),
    exportToExcel: jest.fn(),
    getUnavailabilities: jest.fn(),
    addUnavailability: jest.fn(),
    removeUnavailability: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LecturersController],
      providers: [
        {
          provide: LecturersService,
          useValue: mockLecturersService,
        },
      ],
    }).compile();

    controller = module.get<LecturersController>(LecturersController);
    service = module.get<LecturersService>(LecturersService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should return an array of lecturers', async () => {
      const mockLecturers = [{ id: '1', code: 'D001', name: 'Dr. John Doe' }];
      mockLecturersService.findAll.mockResolvedValue(mockLecturers);

      const result = await controller.findAll({});

      expect(result).toEqual(mockLecturers);
    });
  });

  describe('findOne', () => {
    it('should return a lecturer by id', async () => {
      const mockLecturer = { id: '1', code: 'D001', name: 'Dr. John Doe' };
      mockLecturersService.findOne.mockResolvedValue(mockLecturer);

      const result = await controller.findOne('1');

      expect(result).toEqual(mockLecturer);
    });
  });

  describe('findByCode', () => {
    it('should return a lecturer by code', async () => {
      const mockLecturer = { id: '1', code: 'D001', name: 'Dr. John Doe' };
      mockLecturersService.findByCode.mockResolvedValue(mockLecturer);

      const result = await controller.findByCode('D001');

      expect(result).toEqual(mockLecturer);
    });
  });

  describe('create', () => {
    it('should create a new lecturer', async () => {
      const createDto: CreateLecturerDto = {
        code: 'D001',
        name: 'Dr. John Doe',
        prodiId: '1',
      };
      const mockLecturer = { id: '1', ...createDto };
      mockLecturersService.create.mockResolvedValue(mockLecturer);

      const result = await controller.create(createDto);

      expect(result).toEqual(mockLecturer);
    });
  });

  describe('update', () => {
    it('should update a lecturer', async () => {
      const updateDto: UpdateLecturerDto = { name: 'Dr. Jane Doe' };
      const mockLecturer = { id: '1', code: 'D001', name: 'Dr. Jane Doe' };
      mockLecturersService.update.mockResolvedValue(mockLecturer);

      const result = await controller.update('1', updateDto);

      expect(result).toEqual(mockLecturer);
    });
  });

  describe('remove', () => {
    it('should delete a lecturer', async () => {
      mockLecturersService.remove.mockResolvedValue(undefined);

      await controller.remove('1');

      expect(service.remove).toHaveBeenCalledWith('1');
    });
  });

  describe('bulkDelete', () => {
    it('should bulk delete lecturers with deduplicated ids', async () => {
      const mockResult = { count: 2 };
      mockLecturersService.bulkDelete.mockResolvedValue(mockResult);
      const dto = plainToInstance(BulkDeleteDto, { ids: ['1', '2', '1'] });

      const result = await controller.bulkDelete(dto);

      expect(result).toEqual(mockResult);
      expect(service.bulkDelete).toHaveBeenCalledWith(['1', '2']);
    });
  });

  describe('getCourses', () => {
    it('should return courses taught by lecturer', async () => {
      const mockCourses = [{ id: '1', code: 'INF101', name: 'Programming' }];
      mockLecturersService.getCourses.mockResolvedValue(mockCourses);

      const result = await controller.getCourses('1');

      expect(result).toEqual(mockCourses);
    });
  });
});
