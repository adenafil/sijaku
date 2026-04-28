import { Test, TestingModule } from '@nestjs/testing';
import { CoursesService } from './courses.service';
import {
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

jest.mock('../import/helpers/excel.helper', () => ({
  generateExcelBuffer: jest.fn(() => Buffer.from('excel')),
}));

jest.mock('@sijaku/database', () => ({
  ...jest.requireActual('@sijaku/database'),
  prisma: {
    course: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
      delete: jest.fn(),
    },
    courseLecturer: {
      findFirst: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    courseRoom: {
      findFirst: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
  },
}));

import { prisma } from '@sijaku/database';
import { generateExcelBuffer } from '../import/helpers/excel.helper';
import {
  CreateCourseDto,
  UpdateCourseDto,
  AssignLecturerDto,
  AssignRoomDto,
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
      (prisma.course.findUnique as jest.Mock).mockResolvedValue(mockCourse);

      const result = await service.findOne('1');

      expect(result).toEqual(mockCourse);
    });

    it('should throw NotFoundException when course not found', async () => {
      (prisma.course.findUnique as jest.Mock).mockResolvedValue(null);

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
      const mockCourse = { id: courseId, name: 'Test Course' };
      const mockAssignment = {
        id: '3',
        courseId,
        lecturerId: '2',
        lecturerType: 'PRIMARY_1',
        lecturer: { id: '2', name: 'Dr. John' },
      };

      (prisma.course.findUnique as jest.Mock).mockResolvedValue(mockCourse);
      (prisma.courseLecturer.findFirst as jest.Mock).mockResolvedValue(null);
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
      const mockCourse = { id: courseId, name: 'Test Course' };

      (prisma.course.findUnique as jest.Mock).mockResolvedValue(mockCourse);
      (prisma.courseLecturer.findFirst as jest.Mock).mockResolvedValue({
        id: '3',
      });

      await expect(service.assignLecturer(courseId, assignDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('assignRoom', () => {
    it('should assign a room to a course', async () => {
      const courseId = '1';
      const assignDto: AssignRoomDto = {
        roomId: '2',
        priority: 1,
      };
      const mockCourse = { id: courseId, name: 'Test Course' };
      const mockAssignment = {
        id: '3',
        courseId,
        roomId: '2',
        priority: 1,
        room: { id: '2', name: 'Room 101' },
      };

      (prisma.course.findUnique as jest.Mock).mockResolvedValue(mockCourse);
      (prisma.courseRoom.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.courseRoom.create as jest.Mock).mockResolvedValue(mockAssignment);

      const result = await service.assignRoom(courseId, assignDto);

      expect(result).toEqual(mockAssignment);
    });
  });

  describe('bulkDelete', () => {
    it('should delete all requested courses', async () => {
      const mockCourse = { id: '1', code: 'INF101', name: 'Programming' };
      (prisma.course.findUnique as jest.Mock).mockResolvedValue(mockCourse);
      (prisma.course.delete as jest.Mock).mockResolvedValue(mockCourse);

      const result = await service.bulkDelete(['1', '2']);

      expect(result).toEqual({
        requested: 2,
        processed: 2,
        deleted: 2,
        failed: 0,
        results: [
          { id: '1', success: true },
          { id: '2', success: true },
        ],
      });
    });

    it('should preserve partial success when some ids are missing', async () => {
      (prisma.course.findUnique as jest.Mock)
        .mockResolvedValueOnce({ id: '1', code: 'INF101' })
        .mockResolvedValueOnce(null);
      (prisma.course.delete as jest.Mock).mockResolvedValue({ id: '1' });

      const result = await service.bulkDelete(['1', 'missing']);

      expect(result.deleted).toBe(1);
      expect(result.failed).toBe(1);
      expect(result.results).toEqual([
        { id: '1', success: true },
        { id: 'missing', success: false, message: 'Record not found' },
      ]);
    });

    it('should map foreign key failures to a safe message', async () => {
      (prisma.course.findUnique as jest.Mock).mockResolvedValue({
        id: '1',
        code: 'INF101',
      });
      (prisma.course.delete as jest.Mock).mockRejectedValue({ code: 'P2003' });

      const result = await service.bulkDelete(['1']);

      expect(result.failed).toBe(1);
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
            { lecturerType: 'PRIMARY_1', lecturer: { code: 'NGT' } },
            { lecturerType: 'EXTERNAL_1', lecturer: { code: 'EXT01' } },
          ],
          rooms: [{ priority: 1, room: { code: 'CM-101' } }],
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
            Kode_Dosen1: 'NGT',
            Kode_Dosen2: '',
            Kode_Dosen_Prodi_Lain1: 'EXT01',
            Kode_Dosen_Prodi_Lain2: '',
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
          'Kode_Dosen1',
          'Kode_Dosen2',
          'Kode_Dosen_Prodi_Lain1',
          'Kode_Dosen_Prodi_Lain2',
          'Class_Type',
          'should_on_the_lab',
          'rooms',
        ],
      );
    });
  });
});
