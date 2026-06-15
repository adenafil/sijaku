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
    programStudi: {
      findMany: jest.fn(),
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

    (prisma.programStudi.findMany as jest.Mock).mockResolvedValue([
      { id: 'prodi-1', code: 'IF' },
    ]);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return serialized courses with classes and program studis', async () => {
      const mockCourses = [createCourseRecord()];
      (prisma.course.findMany as jest.Mock).mockResolvedValue(mockCourses);
      (prisma.course.count as jest.Mock).mockResolvedValue(mockCourses.length);

      const result = await service.findAll();

      expect(result.data).toEqual([createSerializedCourse()]);
    });
  });

  describe('findOne', () => {
    it('should return a serialized course by id', async () => {
      (prisma.course.findFirst as jest.Mock).mockResolvedValue(createCourseRecord());

      const result = await service.findOne('course-1');

      expect(result).toEqual(createSerializedCourse());
    });

    it('should throw NotFoundException when course not found', async () => {
      (prisma.course.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(service.findOne('999')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should create a new course with default values', async () => {
      const createDto: CreateCourseDto = {
        classes: [{ prodiId: 'prodi-1', className: 'IF-3A' }],
        code: 'INF101',
        name: 'Introduction to Programming',
        sks: 3,
        peserta: 40,
      };

      (prisma.course.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.course.create as jest.Mock).mockResolvedValue(
        createCourseRecord({
          audienceSignature: 'if-3a',
          code: 'INF101',
          name: 'Introduction to Programming',
          sks: 3,
          peserta: 40,
          kelas: 'IF-3A',
          courseClasses: [
            createCourseClass({
              id: 'course-class-1',
              className: 'IF-3A',
              sortOrder: 1,
            }),
          ],
        }),
      );

      const result = await service.create(createDto);

      expect(prisma.programStudi.findMany).toHaveBeenCalledWith({
        where: { id: { in: ['prodi-1'] } },
        select: { id: true, code: true },
      });
      expect(prisma.course.create).toHaveBeenCalledWith({
        data: {
          versionId: 'version-default',
          audienceSignature: 'if-3a',
          kelas: 'IF-3A',
          code: 'INF101',
          name: 'Introduction to Programming',
          sks: 3,
          jenis: 'WAJIB',
          peserta: 40,
          classType: 'PAGI',
          shouldOnTheLab: false,
          courseClasses: {
            create: [{ prodiId: 'prodi-1', className: 'IF-3A', sortOrder: 1 }],
          },
        },
        include: expect.any(Object),
      });
      expect(result).toEqual(
        createSerializedCourse({
          code: 'INF101',
          name: 'Introduction to Programming',
          sks: 3,
          peserta: 40,
          kelas: 'IF-3A',
          audienceSignature: 'if-3a',
          courseClasses: [
            {
              id: 'course-class-1',
              prodiId: 'prodi-1',
              className: 'IF-3A',
              sortOrder: 1,
              prodi: createProdi(),
            },
          ],
        }),
      );
    });

    it('should throw ConflictException when course already exists', async () => {
      const createDto: CreateCourseDto = {
        classes: [{ prodiId: 'prodi-1', className: 'IF-3A' }],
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
      const courseId = 'course-1';
      const assignDto: AssignLecturerDto = {
        lecturerId: 'lecturer-2',
        lecturerType: 'PRIMARY_1',
      };
      const mockAssignment = {
        id: 'assignment-1',
        courseId,
        lecturerId: 'lecturer-2',
        position: 1,
        lecturer: { id: 'lecturer-2', name: 'Dr. John' },
      };

      (prisma.course.findFirst as jest.Mock).mockResolvedValue(createCourseRecord());
      (prisma.lecturer.findFirst as jest.Mock).mockResolvedValue({ id: 'lecturer-2' });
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
      const courseId = 'course-1';
      const assignDto: AssignLecturerDto = {
        lecturerId: 'lecturer-2',
        lecturerType: 'PRIMARY_1',
      };

      (prisma.course.findFirst as jest.Mock).mockResolvedValue(createCourseRecord());
      (prisma.lecturer.findFirst as jest.Mock).mockResolvedValue({ id: 'lecturer-2' });
      (prisma.courseLecturer.findFirst as jest.Mock).mockResolvedValue({
        id: 'assignment-1',
      });

      await expect(service.assignLecturer(courseId, assignDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('replaceLecturers', () => {
    it('should replace lecturers with ordered positions and return the serialized course', async () => {
      const courseId = 'course-1';
      const dto: ReplaceCourseLecturersDto = { lecturerIds: ['lecturer-2', 'lecturer-3'] };

      (prisma.course.findFirst as jest.Mock)
        .mockResolvedValueOnce(createCourseRecord())
        .mockResolvedValueOnce(
          createCourseRecord({
            lecturers: [
              { id: 'course-lecturer-1', position: 1, lecturer: { id: 'lecturer-2', code: 'D002', name: 'Dr. Two' } },
              { id: 'course-lecturer-2', position: 2, lecturer: { id: 'lecturer-3', code: 'D003', name: 'Dr. Three' } },
            ],
          }),
        );
      (prisma.lecturer.findMany as jest.Mock).mockResolvedValue([
        { id: 'lecturer-2' },
        { id: 'lecturer-3' },
      ]);

      const result = await service.replaceLecturers(courseId, dto);

      expect(prisma.courseLecturer.deleteMany).toHaveBeenCalledWith({ where: { courseId } });
      expect(prisma.courseLecturer.createMany).toHaveBeenCalledWith({
        data: [
          { courseId, lecturerId: 'lecturer-2', position: 1 },
          { courseId, lecturerId: 'lecturer-3', position: 2 },
        ],
      });
      expect(result).toEqual(
        createSerializedCourse({
          lecturers: [
            { id: 'course-lecturer-1', position: 1, lecturer: { id: 'lecturer-2', code: 'D002', name: 'Dr. Two' } },
            { id: 'course-lecturer-2', position: 2, lecturer: { id: 'lecturer-3', code: 'D003', name: 'Dr. Three' } },
          ],
        }),
      );
    });

    it('should reject duplicate lecturer ids', async () => {
      const courseId = 'course-1';
      const dto: ReplaceCourseLecturersDto = { lecturerIds: ['lecturer-2', 'lecturer-2'] };

      (prisma.course.findFirst as jest.Mock).mockResolvedValue(createCourseRecord());

      await expect(service.replaceLecturers(courseId, dto)).rejects.toThrow(BadRequestException);
      expect(prisma.courseLecturer.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('assignRoom', () => {
    it('should assign a room to a course after validating the serialized course lookup', async () => {
      const courseId = 'course-1';
      const assignDto: AssignRoomDto = {
        roomId: 'room-2',
      };
      const mockAssignment = {
        id: 'assignment-1',
        courseId,
        roomId: 'room-2',
        room: { id: 'room-2', name: 'Room 101' },
      };

      (prisma.course.findFirst as jest.Mock).mockResolvedValue(createCourseRecord());
      (prisma.courseRoom.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.courseRoom.create as jest.Mock).mockResolvedValue(mockAssignment);

      const result = await service.assignRoom(courseId, assignDto);

      expect(result).toEqual(mockAssignment);
      expect(prisma.course.findFirst).toHaveBeenCalledWith({
        where: { id: courseId, versionId: 'version-default' },
        include: expect.any(Object),
      });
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
        createCourseRecord({
          code: 'IF13KA14',
          name: 'Kalkulus',
          kelas: 'IF-3A',
          sks: 3,
          peserta: 35,
          lecturers: [
            { position: 1, lecturer: { id: 'lecturer-1', code: 'NGT', name: 'Nugroho' } },
            { position: 2, lecturer: { id: 'lecturer-2', code: 'EXT01', name: 'External' } },
          ],
          rooms: [{ room: { id: 'room-1', code: 'CM-101', name: 'Room 101', capacity: 40 } }],
          courseClasses: [
            createCourseClass({ className: 'IF-3A', sortOrder: 1 }),
          ],
        }),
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

function createProdi(overrides?: Partial<{ id: string; code: string; name: string }>) {
  return {
    id: 'prodi-1',
    code: 'IF',
    name: 'Informatika',
    ...overrides,
  };
}

function createCourseClass(
  overrides?: Partial<{
    id: string;
    prodiId: string;
    className: string;
    sortOrder: number;
    prodi: ReturnType<typeof createProdi>;
  }>,
) {
  return {
    id: 'course-class-1',
    prodiId: 'prodi-1',
    className: 'IF-1A',
    sortOrder: 1,
    prodi: createProdi(),
    ...overrides,
  };
}

function createCourseRecord(overrides?: Record<string, unknown>) {
  return {
    id: 'course-1',
    versionId: 'version-default',
    audienceSignature: 'if-1a',
    kelas: 'IF-1A',
    code: 'IF13AL13',
    name: 'Algoritma',
    sks: 3,
    jenis: 'WAJIB',
    peserta: 35,
    classType: 'PAGI',
    shouldOnTheLab: false,
    courseClasses: [createCourseClass()],
    lecturers: [
      {
        id: 'course-lecturer-1',
        position: 1,
        lecturer: { id: 'lecturer-1', code: 'D001', name: 'Dr. One' },
      },
    ],
    rooms: [
      {
        room: { id: 'room-1', code: 'R101', name: 'Room 101', capacity: 40 },
      },
    ],
    ...overrides,
  };
}

function createSerializedCourse(overrides?: Record<string, unknown>) {
  const course = createCourseRecord(overrides);

  return {
    ...course,
    classes: course.courseClasses,
    programStudis: [createProdi()],
  };
}
