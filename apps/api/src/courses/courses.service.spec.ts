import { Test, TestingModule } from '@nestjs/testing';
import { CoursesService } from './courses.service';
import {
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

jest.mock('../import/helpers/excel.helper', () => ({
  generateExcelBuffer: jest.fn(() => Buffer.from('excel')),
}));

jest.mock('@sijaku/database', () => ({
  ...jest.requireActual('@sijaku/database'),
  prisma: {
    course: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    courseLecturer: {
      findFirst: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
      deleteMany: jest.fn(),
      delete: jest.fn(),
    },
    lecturer: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    courseRoom: {
      findFirst: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    scheduleEntry: {
      findMany: jest.fn(),
    },
    $transaction: jest.fn(async (callback) => callback(prisma)),
  },
}));

import { prisma } from '@sijaku/database';
import { generateExcelBuffer } from '../import/helpers/excel.helper';
import {
  CreateCourseDto,
  UpdateCourseDto,
  AssignLecturerDto,
  AssignRoomDto,
  ReplaceCourseLecturersDto,
} from './dto/course.dto';

describe('CoursesService', () => {
  let service: CoursesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CoursesService],
    }).compile();

    service = module.get<CoursesService>(CoursesService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return an array of courses with relations', async () => {
      const mockCourses = [
        {
          id: '1',
          code: 'INF101',
          name: 'Introduction to Programming',
          prodi: { id: '1', name: 'Sistem Informasi' },
          lecturers: [],
          rooms: [],
        },
      ];
      (prisma.course.findMany as jest.Mock).mockResolvedValue(mockCourses);
      (prisma.course.count as jest.Mock).mockResolvedValue(mockCourses.length);

      const result = await service.findAll();

      expect(result.data).toEqual(mockCourses);
    });
  });

  describe('findOne', () => {
    it('should return a course by id', async () => {
      const mockCourse = {
        id: '1',
        code: 'INF101',
        name: 'Introduction to Programming',
        prodi: { id: '1', name: 'Sistem Informasi' },
      };
      (prisma.course.findFirst as jest.Mock).mockResolvedValue(mockCourse);

      const result = await service.findOne('1');

      expect(result).toEqual(mockCourse);
    });

    it('should throw NotFoundException when course not found', async () => {
      (prisma.course.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(service.findOne('999')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should create a new course with default values', async () => {
      const createDto: CreateCourseDto = {
        prodiId: '1',
        kelas: 'A',
        code: 'INF101',
        name: 'Introduction to Programming',
        sks: 3,
        peserta: 40,
      };
      const mockCourse = {
        id: '1',
        ...createDto,
        jenis: 'WAJIB',
        classType: 'PAGI',
        shouldOnTheLab: false,
        prodi: { id: '1', name: 'Sistem Informasi' },
      };
      (prisma.course.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.course.create as jest.Mock).mockResolvedValue(mockCourse);

      const result = await service.create(createDto);

      expect(result).toEqual(mockCourse);
    });

    it('should throw ConflictException when course already exists', async () => {
      const createDto: CreateCourseDto = {
        prodiId: '1',
        kelas: 'A',
        code: 'INF101',
        name: 'Introduction to Programming',
        sks: 3,
        peserta: 40,
      };
      (prisma.course.findFirst as jest.Mock).mockResolvedValue({ id: '1' });

      await expect(service.create(createDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('assignLecturer', () => {
    it('should assign a lecturer to a course', async () => {
      const courseId = '1';
      const assignDto: AssignLecturerDto = {
        lecturerId: '2',
        lecturerType: 'PRIMARY_1',
      };
      const mockCourse = { id: courseId, name: 'Test Course', lecturers: [], rooms: [], prodi: {} };
      const mockAssignment = {
        id: '3',
        courseId,
        lecturerId: '2',
        position: 1,
        lecturer: { id: '2', name: 'Dr. John' },
      };

      (prisma.course.findFirst as jest.Mock).mockResolvedValue(mockCourse);
      (prisma.lecturer.findFirst as jest.Mock).mockResolvedValue({ id: '2' });
      (prisma.courseLecturer.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.courseLecturer.findFirst as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
      (prisma.courseLecturer.create as jest.Mock).mockResolvedValue(
        mockAssignment,
      );

      const result = await service.assignLecturer(courseId, assignDto);

      expect(result).toEqual(mockAssignment);
    });

    it('should throw ConflictException when lecturer already assigned', async () => {
      const courseId = '1';
      const assignDto: AssignLecturerDto = {
        lecturerId: '2',
        lecturerType: 'PRIMARY_1',
      };
      const mockCourse = { id: courseId, name: 'Test Course', lecturers: [], rooms: [], prodi: {} };

      (prisma.course.findFirst as jest.Mock).mockResolvedValue(mockCourse);
      (prisma.lecturer.findFirst as jest.Mock).mockResolvedValue({ id: '2' });
      (prisma.courseLecturer.findFirst as jest.Mock).mockResolvedValue({
        id: '3',
      });

      await expect(service.assignLecturer(courseId, assignDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('replaceLecturers', () => {
    it('should replace lecturers with ordered positions', async () => {
      const courseId = '1';
      const dto: ReplaceCourseLecturersDto = { lecturerIds: ['2', '3'] };
      const course = { id: courseId, name: 'Test Course', lecturers: [], rooms: [], prodi: {} };

      (prisma.course.findFirst as jest.Mock)
        .mockResolvedValueOnce(course)
        .mockResolvedValueOnce({ ...course, lecturers: dto.lecturerIds.map((id, index) => ({ id: `${index + 1}`, position: index + 1, lecturer: { id } })) });
      (prisma.lecturer.findMany as jest.Mock).mockResolvedValue([
        { id: '2' },
        { id: '3' },
      ]);

      const result = await service.replaceLecturers(courseId, dto);

      expect(prisma.courseLecturer.deleteMany).toHaveBeenCalledWith({ where: { courseId } });
      expect(prisma.courseLecturer.createMany).toHaveBeenCalledWith({
        data: [
          { courseId, lecturerId: '2', position: 1 },
          { courseId, lecturerId: '3', position: 2 },
        ],
      });
      expect(result.lecturers).toHaveLength(2);
    });

    it('should reject duplicate lecturer ids', async () => {
      const courseId = '1';
      const dto: ReplaceCourseLecturersDto = { lecturerIds: ['2', '2'] };
      const course = { id: courseId, name: 'Test Course', lecturers: [], rooms: [], prodi: {} };

      (prisma.course.findFirst as jest.Mock).mockResolvedValue(course);

      await expect(service.replaceLecturers(courseId, dto)).rejects.toThrow(BadRequestException);
      expect(prisma.courseLecturer.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('assignRoom', () => {
    it('should assign a room to a course', async () => {
      const courseId = '1';
      const assignDto: AssignRoomDto = {
        roomId: '2',
      };
      const mockCourse = { id: courseId, name: 'Test Course', lecturers: [], rooms: [], prodi: {} };
      const mockAssignment = {
        id: '3',
        courseId,
        roomId: '2',
        room: { id: '2', name: 'Room 101' },
      };

      (prisma.course.findFirst as jest.Mock).mockResolvedValue(mockCourse);
      (prisma.courseRoom.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.courseRoom.create as jest.Mock).mockResolvedValue(mockAssignment);

      const result = await service.assignRoom(courseId, assignDto);

      expect(result).toEqual(mockAssignment);
    });
  });

  describe('bulkDelete', () => {
    it('should delete all requested courses', async () => {
      (prisma.course.deleteMany as jest.Mock).mockResolvedValue({ count: 2 });

      const result = await service.bulkDelete(['1', '2']);

      expect(result).toEqual({ count: 2 });
      expect(prisma.course.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: ['1', '2'] }, versionId: 'version-default' },
      });
    });
  });

  describe('exportToExcel', () => {
    it('should export the official import/export contract shape', async () => {
      (prisma.course.findMany as jest.Mock).mockResolvedValue([
        {
          id: '1',
          code: 'IF13KA14',
          name: 'Kalkulus',
          kelas: 'IF-3A',
          sks: 3,
          jenis: 'WAJIB',
          peserta: 35,
          classType: 'PAGI',
          shouldOnTheLab: false,
          prodi: { name: 'Informatika' },
          lecturers: [
            { position: 1, lecturer: { code: 'NGT' } },
            { position: 2, lecturer: { code: 'EXT01' } },
          ],
          rooms: [{ room: { code: 'CM-101' } }],
        },
      ]);
      (prisma.course.count as jest.Mock).mockResolvedValue(1);

      const buffer = await service.exportToExcel();

      expect(buffer).toEqual(Buffer.from('excel'));
      expect(generateExcelBuffer).toHaveBeenCalledWith(
        [
          {
            Prodi: 'Informatika',
            Kelas: 'IF-3A',
            Kode_Matakuliah: 'IF13KA14',
            Mata_Kuliah: 'Kalkulus',
            SKS: 3,
            Jenis: 'wajib',
            Peserta: 35,
            Lecturers: 'NGT, EXT01',
            Class_Type: 'pagi',
            should_on_the_lab: 'no',
            rooms: 'CM-101',
          },
        ],
        'Courses Backup',
        [
          'Prodi',
          'Kelas',
          'Kode_Matakuliah',
          'Mata_Kuliah',
          'SKS',
          'Jenis',
          'Peserta',
          'Lecturers',
          'Class_Type',
          'should_on_the_lab',
          'rooms',
        ],
      );
    });
  });
});
