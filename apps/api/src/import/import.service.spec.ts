import { Test, TestingModule } from '@nestjs/testing';
import { ImportService } from './import.service';

// Mock the helpers module
jest.mock('./helpers/excel.helper', () => ({
  parseExcelFile: jest.fn(),
  parseDay: jest.fn((day) => day?.toUpperCase()),
  parsePreferredTime: jest.fn(() => [
    { day: 'SENIN', startSlot: 1, endSlot: 11 },
  ]),
  parseRoomType: jest.fn((type) => type?.toUpperCase() || 'THEORY'),
  parseCourseType: jest.fn((type) => type?.toUpperCase() || 'WAJIB'),
  parseClassType: jest.fn((type) => type?.toUpperCase() || 'PAGI'),
  normalizeProdiName: jest.fn((name) => name),
  parseKelasToClasses: jest.fn(
    (kelas) => kelas?.split(',').map((c: string) => c.trim()) || [],
  ),
  generateExcelBuffer: jest.fn((data) => Buffer.from(JSON.stringify(data))),
  getFieldValue: jest.fn((row, ...fieldNames) => {
    // Mock implementation that checks the row for the first matching field
    for (const name of fieldNames) {
      if (row[name] !== undefined && row[name] !== null && row[name] !== '') {
        return row[name];
      }
      // Check case-insensitive
      const lowerName = name.toLowerCase();
      for (const key of Object.keys(row)) {
        if (
          key.toLowerCase() === lowerName &&
          row[key] !== undefined &&
          row[key] !== null &&
          row[key] !== ''
        ) {
          return row[key];
        }
      }
    }
    return undefined;
  }),
  ExcelRow: {},
}));

jest.mock('@sijaku/database', () => ({
  prisma: {
    $transaction: jest.fn((ops) => Promise.all(ops)),
    programStudi: {
      findMany: jest.fn(),
    },
    lecturer: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    room: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    course: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    courseClass: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
      upsert: jest.fn(),
    },
    courseLecturer: {
      deleteMany: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
    },
    courseRoom: {
      deleteMany: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
    },
    lecturerResearchDay: {
      deleteMany: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
    },
    lecturerPreferredTime: {
      deleteMany: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
    },
  },
}));

import { prisma } from '@sijaku/database';
import { parseExcelFile } from './helpers/excel.helper';

describe('ImportService', () => {
  let service: ImportService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ImportService],
    }).compile();

    service = module.get<ImportService>(ImportService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('importRooms', () => {
    beforeEach(() => {
      (prisma.room.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.room.create as jest.Mock).mockImplementation((data: any) =>
        Promise.resolve({ id: '1', ...data.data }),
      );
    });

    it('should import rooms from Excel buffer', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          code: 'CM-101',
          name: 'Cendekia Merdeka 101',
          type: 'theory',
          capacity: 40,
        },
        {
          code: 'Lab-1',
          name: 'Laboratorium Multimedia 1',
          type: 'lab_multimedia',
          capacity: 30,
        },
      ]);

      const result = await service.importRooms(mockExcelBuffer);

      expect(result.imported).toBe(2);
      expect(result.failed).toBe(0);
      expect(prisma.room.create).toHaveBeenCalledTimes(2);
    });

    it('should skip existing rooms when overwrite is false', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (prisma.room.findUnique as jest.Mock).mockResolvedValue({
        id: '1',
        code: 'CM-101',
        name: 'Existing Room',
      });

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          code: 'CM-101',
          name: 'Cendekia Merdeka 101',
          type: 'theory',
          capacity: 40,
        },
      ]);

      const result = await service.importRooms(mockExcelBuffer, false);

      expect(result.skipped).toBe(1);
      expect(result.imported).toBe(0);
      expect(prisma.room.create).not.toHaveBeenCalled();
    });

    it('should update existing rooms when overwrite is true', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (prisma.room.findUnique as jest.Mock).mockResolvedValue({
        id: '1',
        code: 'CM-101',
        name: 'Old Name',
      });
      (prisma.room.update as jest.Mock).mockResolvedValue({
        id: '1',
        code: 'CM-101',
        name: 'Cendekia Merdeka 101',
      });

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          code: 'CM-101',
          name: 'Cendekia Merdeka 101',
          type: 'theory',
          capacity: 40,
        },
      ]);

      const result = await service.importRooms(mockExcelBuffer, true);

      expect(result.updated).toBe(1);
      expect(prisma.room.update).toHaveBeenCalled();
    });

    it('should handle missing required fields', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          name: 'Room Without Code',
          type: 'theory',
          capacity: 40,
        },
      ]);

      const result = await service.importRooms(mockExcelBuffer);

      expect(result.failed).toBe(1);
      expect(result.errors[0].message).toContain('code is required');
    });
  });

  describe('importLecturers', () => {
    beforeEach(() => {
      (prisma.programStudi.findMany as jest.Mock).mockResolvedValue([
        { id: '1', name: 'Informatika', code: 'INF' },
      ]);
      (prisma.lecturer.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.lecturer.create as jest.Mock).mockImplementation((data: any) =>
        Promise.resolve({ id: '1', ...data.data }),
      );
    });

    it('should import lecturers from Excel buffer', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          prodi: 'Informatika',
          code: 'NGT',
          name: 'Dr. Nama Lengkap',
          transitTime: 15,
          maxDailyPeriods: 4,
          preferredRoom: 'CM-206',
          researchDay: 'Friday',
          preferredTime: '07.30 - 17.00 Monday',
        },
      ]);

      const result = await service.importLecturers(mockExcelBuffer);

      expect(result.imported).toBe(1);
      expect(result.failed).toBe(0);
      expect(prisma.lecturer.create).toHaveBeenCalled();
    });

    it('should create research days and preferred times', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          prodi: 'Informatika',
          code: 'NGT',
          name: 'Dr. Nama Lengkap',
          transitTime: 15,
          maxDailyPeriods: 4,
          researchDay: 'Friday',
          preferredTime: '07.30 - 17.00 Monday',
        },
      ]);

      await service.importLecturers(mockExcelBuffer);

      expect(prisma.lecturerResearchDay.createMany).toHaveBeenCalled();
      expect(prisma.lecturerPreferredTime.createMany).toHaveBeenCalled();
    });

    it('should throw error when prodi not found', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (prisma.programStudi.findMany as jest.Mock).mockResolvedValue([]);

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          prodi: 'Unknown Prodi',
          code: 'NGT',
          name: 'Dr. Nama Lengkap',
        },
      ]);

      const result = await service.importLecturers(mockExcelBuffer);

      expect(result.failed).toBe(1);
      expect(result.errors[0].message).toContain('Program Studi not found');
    });
  });

  describe('importCourses', () => {
    beforeEach(() => {
      (prisma.programStudi.findMany as jest.Mock).mockResolvedValue([
        { id: '1', name: 'Informatika', code: 'INF' },
      ]);
      (prisma.lecturer.findMany as jest.Mock).mockResolvedValue([
        { id: '1', code: 'NGT', name: 'Dr. Nama' },
        { id: '2', code: 'PAY', name: 'Prof. Nama' },
      ]);
      (prisma.room.findMany as jest.Mock).mockResolvedValue([
        { id: '1', code: 'CM-101' },
        { id: '2', code: 'CM-102' },
      ]);
      (prisma.course.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.course.create as jest.Mock).mockImplementation((data: any) =>
        Promise.resolve({ id: '1', ...data.data }),
      );
    });

    it('should import courses from Excel buffer', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          prodi: 'Informatika',
          kelas: 'IF-3A',
          kodeMatakuliah: 'IF13KA14',
          mataKuliah: 'Kalkulus',
          sks: 3,
          jenis: 'wajib',
          peserta: 35,
          classType: 'pagi',
          shouldOnTheLab: 'no',
          kodeDosen1: 'NGT',
          kodeDosen2: 'PAY',
          rooms: 'CM-101, CM-102',
        },
      ]);

      const result = await service.importCourses(mockExcelBuffer);

      expect(result.imported).toBe(1);
      expect(result.failed).toBe(0);
      expect(prisma.course.create).toHaveBeenCalled();
      expect(prisma.courseLecturer.createMany).toHaveBeenCalled();
      expect(prisma.courseRoom.createMany).toHaveBeenCalled();
    });

    it('should create CourseClass entries for each class', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          prodi: 'Informatika',
          kelas: 'IF-3A, IF-3B',
          kodeMatakuliah: 'IF13KA14',
          mataKuliah: 'Kalkulus',
          sks: 3,
          jenis: 'wajib',
          peserta: 35,
          classType: 'pagi',
          shouldOnTheLab: 'no',
          kodeDosen1: 'NGT',
        },
      ]);

      await service.importCourses(mockExcelBuffer);

      expect(prisma.courseClass.createMany).toHaveBeenCalled();
    });

    it('should throw error when lecturer not found', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          prodi: 'Informatika',
          kelas: 'IF-3A',
          kodeMatakuliah: 'IF13KA14',
          mataKuliah: 'Kalkulus',
          sks: 3,
          kodeDosen1: 'UNKNOWN',
        },
      ]);

      const result = await service.importCourses(mockExcelBuffer);

      expect(result.failed).toBe(1);
      expect(result.errors[0].message).toContain('Lecturer not found');
    });
  });

  describe('exportRooms', () => {
    it('should export rooms to Excel buffer', async () => {
      (prisma.room.findMany as jest.Mock).mockResolvedValue([
        {
          id: '1',
          code: 'CM-101',
          name: 'Cendekia Merdeka 101',
          type: 'THEORY',
          capacity: 40,
        },
        {
          id: '2',
          code: 'Lab-1',
          name: 'Laboratorium 1',
          type: 'LAB_MULTIMEDIA',
          capacity: 30,
        },
      ]);

      const buffer = await service.exportRooms({});

      expect(buffer).toBeInstanceOf(Buffer);
      expect(prisma.room.findMany).toHaveBeenCalled();
    });

    it('should filter by room type', async () => {
      (prisma.room.findMany as jest.Mock).mockResolvedValue([]);

      await service.exportRooms({ roomType: 'THEORY' });

      expect(prisma.room.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { type: 'THEORY' },
        }),
      );
    });
  });

  describe('exportLecturers', () => {
    it('should export lecturers with research days and preferred times', async () => {
      (prisma.lecturer.findMany as jest.Mock).mockResolvedValue([
        {
          id: '1',
          code: 'NGT',
          name: 'Dr. Nama',
          prodi: { name: 'Informatika' },
          transitTime: 15,
          maxDailyPeriods: 4,
          preferredRoom: 'CM-101',
          researchDays: [{ day: 'JUMAT' }],
          preferredTimes: [{ day: 'SENIN', startSlot: 1, endSlot: 11 }],
        },
      ]);

      const buffer = await service.exportLecturers({});

      expect(buffer).toBeInstanceOf(Buffer);
      expect(prisma.lecturer.findMany).toHaveBeenCalled();
    });
  });

  describe('exportCourses', () => {
    it('should export courses with lecturers and rooms', async () => {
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
          lecturers: [{ lecturerType: 'PRIMARY_1', lecturer: { code: 'NGT' } }],
          rooms: [{ room: { code: 'CM-101' } }],
        },
      ]);

      const buffer = await service.exportCourses({});

      expect(buffer).toBeInstanceOf(Buffer);
      expect(prisma.course.findMany).toHaveBeenCalled();
    });
  });

  describe('getRoomsTemplate', () => {
    it('should return rooms template buffer', () => {
      const buffer = service.getRoomsTemplate();

      expect(buffer).toBeInstanceOf(Buffer);
    });
  });

  describe('getLecturersTemplate', () => {
    it('should return lecturers template buffer', () => {
      const buffer = service.getLecturersTemplate();

      expect(buffer).toBeInstanceOf(Buffer);
    });
  });

  describe('getCoursesTemplate', () => {
    it('should return courses template buffer', () => {
      const buffer = service.getCoursesTemplate();

      expect(buffer).toBeInstanceOf(Buffer);
    });
  });
});
