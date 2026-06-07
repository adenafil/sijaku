import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';
import {
  CreateCourseDto,
  UpdateCourseDto,
  AssignLecturerDto,
  ReplaceCourseLecturersDto,
  AssignRoomDto,
  BulkDeleteDto,
} from './dto/course.dto';

describe('CoursesController', () => {
  let controller: CoursesController;
  let service: CoursesService;

  const mockCoursesService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    findByCode: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    bulkDelete: jest.fn(),
    replaceLecturers: jest.fn(),
    assignLecturer: jest.fn(),
    removeLecturer: jest.fn(),
    assignRoom: jest.fn(),
    removeRoom: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CoursesController],
      providers: [
        {
          provide: CoursesService,
          useValue: mockCoursesService,
        },
      ],
    }).compile();

    controller = module.get<CoursesController>(CoursesController);
    service = module.get<CoursesService>(CoursesService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should return an array of courses', async () => {
      const mockCourses = [{ id: '1', code: 'INF101', name: 'Programming' }];
      mockCoursesService.findAll.mockResolvedValue(mockCourses);

      const result = await controller.findAll({});

      expect(result).toEqual(mockCourses);
    });
  });

  describe('findOne', () => {
    it('should return a course by id', async () => {
      const mockCourse = { id: '1', code: 'INF101', name: 'Programming' };
      mockCoursesService.findOne.mockResolvedValue(mockCourse);

      const result = await controller.findOne('1');

      expect(result).toEqual(mockCourse);
    });
  });

  describe('findByCode', () => {
    it('should return course(s) by code', async () => {
      const mockCourse = { id: '1', code: 'INF101', name: 'Programming' };
      mockCoursesService.findByCode.mockResolvedValue(mockCourse);

      const result = await controller.findByCode('INF101', 'A');

      expect(result).toEqual(mockCourse);
    });
  });

  describe('create', () => {
    it('should create a new course', async () => {
      const createDto: CreateCourseDto = {
        prodiId: '1',
        kelas: 'A',
        code: 'INF101',
        name: 'Programming',
        sks: 3,
        peserta: 40,
      };
      const mockCourse = { id: '1', ...createDto };
      mockCoursesService.create.mockResolvedValue(mockCourse);

      const result = await controller.create(createDto);

      expect(result).toEqual(mockCourse);
    });
  });

  describe('update', () => {
    it('should update a course', async () => {
      const updateDto: UpdateCourseDto = { name: 'Advanced Programming' };
      const mockCourse = {
        id: '1',
        code: 'INF101',
        name: 'Advanced Programming',
      };
      mockCoursesService.update.mockResolvedValue(mockCourse);

      const result = await controller.update('1', updateDto);

      expect(result).toEqual(mockCourse);
    });
  });

  describe('remove', () => {
    it('should delete a course', async () => {
      mockCoursesService.remove.mockResolvedValue(undefined);

      await controller.remove('1');

      expect(service.remove).toHaveBeenCalledWith('1');
    });
  });

  describe('bulkDelete', () => {
    it('should bulk delete courses with deduplicated ids', async () => {
      const mockResult = { count: 2 };
      mockCoursesService.bulkDelete.mockResolvedValue(mockResult);
      const dto = plainToInstance(BulkDeleteDto, { ids: ['1', '2', '1'] });

      const result = await controller.bulkDelete(dto);

      expect(result).toEqual(mockResult);
      expect(service.bulkDelete).toHaveBeenCalledWith(['1', '2']);
    });
  });

  describe('assignLecturer', () => {
    it('should assign a lecturer to a course', async () => {
      const assignDto: AssignLecturerDto = {
        lecturerId: '2',
        lecturerType: 'PRIMARY_1',
      };
      const mockAssignment = { id: '3', ...assignDto };
      mockCoursesService.assignLecturer.mockResolvedValue(mockAssignment);

      const result = await controller.assignLecturer('1', assignDto);

      expect(result).toEqual(mockAssignment);
    });
  });

  describe('replaceLecturers', () => {
    it('should replace lecturers for a course', async () => {
      const dto: ReplaceCourseLecturersDto = {
        lecturerIds: ['2', '3'],
      };
      const mockCourse = { id: '1', lecturers: [{ position: 1 }, { position: 2 }] };
      mockCoursesService.replaceLecturers.mockResolvedValue(mockCourse);

      const result = await controller.replaceLecturers('1', dto);

      expect(result).toEqual(mockCourse);
      expect(service.replaceLecturers).toHaveBeenCalledWith('1', dto);
    });
  });

  describe('assignRoom', () => {
    it('should assign a room to a course', async () => {
      const assignDto: AssignRoomDto = { roomId: '2' };
      const mockAssignment = { id: '3', ...assignDto };
      mockCoursesService.assignRoom.mockResolvedValue(mockAssignment);

      const result = await controller.assignRoom('1', assignDto);

      expect(result).toEqual(mockAssignment);
    });
  });
});
