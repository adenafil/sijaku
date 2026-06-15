import { Test, TestingModule } from '@nestjs/testing';
import { ImportService } from './import.service';

// Mock the helpers module
jest.mock('./helpers/excel.helper', () => ({
  parseExcelFile: jest.fn(),
  parseDay: jest.fn((day) => day?.toUpperCase()),
  parsePreferredTime: jest.fn(() => [
    { day: 'MONDAY', startSlot: 1, endSlot: 11 },
  ]),
  parseRoomType: jest.fn((type) => {
    const normalized = String(type ?? '').toLowerCase().trim();

    if (
      ['lab_multimedia', 'lab multimedia', 'lab', 'laboratory'].includes(
        normalized,
      )
    ) {
      return 'LAB_MULTIMEDIA';
    }

    return 'THEORY';
  }),
  parseRoomLocation: jest.fn((value) => {
    return String(value ?? '').trim().toUpperCase() === 'A' ? 'A' : 'B';
  }),
  parseCourseType: jest.fn((type) => type?.toUpperCase() || 'WAJIB'),
  parseClassType: jest.fn((type) => type?.toUpperCase() || 'PAGI'),
  parseLabFlag: jest.fn((value) => {
    const normalized = String(value ?? '').toLowerCase().trim();
    if (['yes', 'true', '1', 'ya'].includes(normalized)) return true;
    if (['no', 'false', '0', 'tidak', ''].includes(normalized)) return false;
    throw new Error('invalid lab flag');
  }),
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
  ...jest.requireActual('@sijaku/database'),
  prisma: {
    $transaction: jest.fn((ops) => Promise.all(ops)),
    programStudi: {
      findMany: jest.fn(),
    },
    lecturer: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    room: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    course: {
      findMany: jest.fn(),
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
    lecturerUnavailability: {
      deleteMany: jest.fn(),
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
      (prisma.room.findMany as jest.Mock).mockResolvedValue([]);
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
          location: 'B',
          type: 'theory',
          capacity: 40,
        },
        {
          code: 'Lab-1',
          name: 'Laboratorium Multimedia 1',
          location: 'A',
          type: 'lab_multimedia',
          capacity: 30,
        },
      ]);

      const result = await service.importRooms(mockExcelBuffer);

      expect(result.imported).toBe(2);
      expect(result.failed).toBe(0);
      expect(prisma.room.create).toHaveBeenCalledTimes(2);
    });

    it('should accept the official room contract headers and type labels', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          Code: 'Lab-1',
          Name: 'Laboratorium Multimedia 1',
          Type: 'Lab Multimedia',
          Capacity: 30,
          Location: 'A',
        },
      ]);

      const result = await service.importRooms(mockExcelBuffer);

      expect(result.imported).toBe(1);
      expect(prisma.room.create).toHaveBeenCalledWith({
        data: {
          versionId: 'version-default',
          code: 'Lab-1',
          name: 'Laboratorium Multimedia 1',
          location: 'A',
          type: 'LAB_MULTIMEDIA',
          capacity: 30,
        },
      });
    });

    it('should keep supporting legacy lowercase headers and room types', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          code: 'Lab-2',
          name: 'Laboratorium Multimedia 2',
          location: 'B',
          type: 'lab_multimedia',
          capacity: 24,
        },
      ]);

      const result = await service.importRooms(mockExcelBuffer);

      expect(result.imported).toBe(1);
      expect(prisma.room.create).toHaveBeenCalledWith({
        data: {
          versionId: 'version-default',
          code: 'Lab-2',
          name: 'Laboratorium Multimedia 2',
          location: 'B',
          type: 'LAB_MULTIMEDIA',
          capacity: 24,
        },
      });
    });

    it('should skip existing rooms when overwrite is false', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (prisma.room.findMany as jest.Mock).mockResolvedValue([
        {
          id: '1',
          code: 'CM-101',
          name: 'Existing Room',
        },
      ]);

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          code: 'CM-101',
          name: 'Cendekia Merdeka 101',
          location: 'B',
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

      (prisma.room.findMany as jest.Mock).mockResolvedValue([
        {
          id: '1',
          code: 'CM-101',
          name: 'Old Name',
        },
      ]);
      (prisma.room.update as jest.Mock).mockResolvedValue({
        id: '1',
        code: 'CM-101',
        name: 'Cendekia Merdeka 101',
      });

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          code: 'CM-101',
          name: 'Cendekia Merdeka 101',
          location: 'B',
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
          location: 'B',
          type: 'theory',
          capacity: 40,
        },
      ]);

      const result = await service.importRooms(mockExcelBuffer);

      expect(result.failed).toBe(1);
      expect(result.errors[0].message).toContain('code is required');
    });

    it('should reject room rows that omit Location from the official template', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          Code: 'CM-101',
          Name: 'Cendekia Merdeka 101',
          Type: 'theory',
          Capacity: 40,
        },
      ]);

      const result = await service.importRooms(mockExcelBuffer);

      expect(result.failed).toBe(1);
      expect(result.errors[0].message).toContain('location is required');
      expect(prisma.room.create).not.toHaveBeenCalled();
    });
  });

  describe('importLecturers', () => {
    beforeEach(() => {
      (prisma.programStudi.findMany as jest.Mock).mockResolvedValue([
        { id: '1', name: 'Informatika', code: 'IF' },
      ]);
      (prisma.lecturer.findMany as jest.Mock).mockResolvedValue([]);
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

    it('should accept the official dosen contract headers', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          Prodi: 'Informatika',
          Code: 'NGT',
          Name: 'Dr. Nama Lengkap',
          Unavailability: '07.30 - 17.00 Monday',
        },
      ]);

      const result = await service.importLecturers(mockExcelBuffer);

      expect(result.imported).toBe(1);
      expect(prisma.lecturer.create).toHaveBeenCalledWith({
        data: {
          versionId: 'version-default',
          prodiId: '1',
          code: 'NGT',
          name: 'Dr. Nama Lengkap',
        },
      });
    });

    it('should keep supporting legacy camelCase lecturer headers', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          prodi: 'Informatika',
          code: 'NGT',
          name: 'Dr. Nama Lengkap',
          unavailability: '07.30 - 17.00 Monday',
        },
      ]);

      const result = await service.importLecturers(mockExcelBuffer);

      expect(result.imported).toBe(1);
      expect(prisma.lecturer.create).toHaveBeenCalled();
    });

    it('should create lecturer unavailabilities', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          prodi: 'Informatika',
          code: 'NGT',
          name: 'Dr. Nama Lengkap',
          unavailability: '07.30 - 17.00 Monday',
        },
      ]);

      await service.importLecturers(mockExcelBuffer);

      expect(prisma.lecturerUnavailability.createMany).toHaveBeenCalled();
    });

    it('should bulk reset lecturer unavailabilities for overwritten lecturer ids', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (prisma.lecturer.findMany as jest.Mock).mockResolvedValue([
        { id: '1', code: 'NGT', name: 'Old Name' },
      ]);
      (prisma.lecturer.update as jest.Mock).mockResolvedValue({
        id: '1',
        code: 'NGT',
        name: 'Updated Name',
      });
      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          prodi: 'Informatika',
          code: 'NGT',
          name: 'Updated Name',
          unavailability: '07.30 - 17.00 Monday',
        },
      ]);

      await service.importLecturers(mockExcelBuffer, true);

      expect(prisma.lecturerUnavailability.deleteMany).toHaveBeenCalledWith({
        where: { lecturerId: { in: ['1'] } },
      });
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
        { id: '1', name: 'Informatika', code: 'IF' },
      ]);
      (prisma.lecturer.findMany as jest.Mock).mockResolvedValue([
        { id: '1', code: 'NGT', name: 'Dr. Nama' },
        { id: '2', code: 'PAY', name: 'Prof. Nama' },
      ]);
      (prisma.room.findMany as jest.Mock).mockResolvedValue([
        { id: '1', code: 'CM-101' },
        { id: '2', code: 'CM-102' },
      ]);
      (prisma.course.findMany as jest.Mock).mockResolvedValue([]);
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
          lecturers: 'NGT, PAY',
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
          lecturers: 'NGT',
        },
      ]);

      await service.importCourses(mockExcelBuffer);

      expect(prisma.courseClass.createMany).toHaveBeenCalledWith({
        data: [
          { courseId: '1', prodiId: '1', className: 'IF-3A', sortOrder: 1 },
          { courseId: '1', prodiId: '1', className: 'IF-3B', sortOrder: 2 },
        ],
        skipDuplicates: true,
      });
    });

    it('should bulk reset course relations once per chunk', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          prodi: 'Informatika',
          kelas: 'IF-3A',
          kodeMatakuliah: 'IF13KA14',
          mataKuliah: 'Kalkulus',
          sks: 3,
          lecturers: 'NGT',
          rooms: 'CM-101',
        },
      ]);

      await service.importCourses(mockExcelBuffer);

      expect(prisma.courseClass.deleteMany).toHaveBeenCalledWith({
        where: { courseId: { in: ['1'] } },
      });
      expect(prisma.courseLecturer.deleteMany).toHaveBeenCalledWith({
        where: { courseId: { in: ['1'] } },
      });
      expect(prisma.courseRoom.deleteMany).toHaveBeenCalledWith({
        where: { courseId: { in: ['1'] } },
      });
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
          lecturers: 'UNKNOWN',
        },
      ]);

      const result = await service.importCourses(mockExcelBuffer);

      expect(result.failed).toBe(1);
      expect(result.errors[0].message).toContain('Lecturer not found');
      expect(prisma.course.create).not.toHaveBeenCalled();
    });

    it('should throw error when room not found', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          prodi: 'Informatika',
          kelas: 'IF-3A',
          kodeMatakuliah: 'IF13KA14',
          mataKuliah: 'Kalkulus',
          sks: 3,
          lecturers: 'NGT',
          rooms: 'CM-404',
        },
      ]);

      const result = await service.importCourses(mockExcelBuffer);

      expect(result.failed).toBe(1);
      expect(result.errors[0].message).toContain('Room not found: CM-404');
      expect(prisma.course.create).not.toHaveBeenCalled();
    });

    it('should reject course rows without lecturers and keep relations untouched', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          prodi: 'Informatika',
          kelas: 'IF-3A',
          kodeMatakuliah: 'IF13KA14',
          mataKuliah: 'Kalkulus',
          sks: 3,
          rooms: 'CM-101',
        },
      ]);

      const result = await service.importCourses(mockExcelBuffer, true);

      expect(result.failed).toBe(1);
      expect(result.errors[0].message).toContain(
        'At least one lecturer is required for course IF13KA14 - IF-3A',
      );
      expect(prisma.course.create).not.toHaveBeenCalled();
      expect(prisma.course.update).not.toHaveBeenCalled();
      expect(prisma.courseLecturer.deleteMany).not.toHaveBeenCalled();
    });

    it('should keep processing after an invalid row', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          prodi: 'Informatika',
          kelas: 'IF-3A',
          kodeMatakuliah: 'IF13KA14',
          mataKuliah: 'Kalkulus',
          sks: 3,
          lecturers: 'UNKNOWN',
        },
        {
          prodi: 'Informatika',
          kelas: 'IF-3B',
          kodeMatakuliah: 'IF13KA15',
          mataKuliah: 'Aljabar',
          sks: 3,
          lecturers: 'NGT',
        },
      ]);

      const result = await service.importCourses(mockExcelBuffer);

      expect(result.failed).toBe(1);
      expect(result.imported).toBe(1);
      expect(result.errors[0].message).toContain('Lecturer not found: UNKNOWN');
    });

    it('should preserve lecturer ordering from the Lecturers column', async () => {
      const mockExcelBuffer = Buffer.from('mock excel data');

      (prisma.lecturer.findMany as jest.Mock).mockResolvedValue([
        { id: '1', code: 'NGT', name: 'Dr. Nama' },
        { id: '2', code: 'EXT01', name: 'Dosen Eksternal' },
      ]);

      (parseExcelFile as jest.Mock).mockReturnValue([
        {
          prodi: 'Informatika',
          kelas: 'IF-3A',
          kodeMatakuliah: 'IF13KA14',
          mataKuliah: 'Kalkulus',
          sks: 3,
          lecturers: 'NGT, EXT01',
        },
      ]);

      await service.importCourses(mockExcelBuffer);

      expect(prisma.courseLecturer.createMany).toHaveBeenCalledWith({
        data: [
          { courseId: '1', lecturerId: '1', position: 1 },
          { courseId: '1', lecturerId: '2', position: 2 },
        ],
        skipDuplicates: true,
      });
    });
  });

  describe('exportRooms', () => {
    it('should export rooms using the official import-ready contract', async () => {
      (prisma.room.findMany as jest.Mock).mockResolvedValue([
        {
          id: '1',
          code: 'CM-101',
          name: 'Cendekia Merdeka 101',
          location: 'B',
          type: 'THEORY',
          capacity: 40,
        },
        {
          id: '2',
          code: 'Lab-1',
          name: 'Laboratorium 1',
          location: 'A',
          type: 'LAB_MULTIMEDIA',
          capacity: 30,
        },
      ]);

      const buffer = await service.exportRooms({});
      const data = JSON.parse(buffer.toString());

      expect(buffer).toBeInstanceOf(Buffer);
      expect(prisma.room.findMany).toHaveBeenCalled();
      expect(Object.keys(data[0])).toEqual(['Code', 'Name', 'Type', 'Capacity', 'Location']);
      expect(data).toEqual([
        {
          Code: 'CM-101',
          Name: 'Cendekia Merdeka 101',
          Type: 'theory',
          Capacity: 40,
          Location: 'B',
        },
        {
          Code: 'Lab-1',
          Name: 'Laboratorium 1',
          Type: 'Lab Multimedia',
          Capacity: 30,
          Location: 'A',
        },
      ]);
    });

    it('should filter by room type', async () => {
      (prisma.room.findMany as jest.Mock).mockResolvedValue([]);

      await service.exportRooms({ roomType: 'THEORY' });

      expect(prisma.room.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { type: 'THEORY', versionId: 'version-default' },
        }),
      );
    });
  });

  describe('exportLecturers', () => {
    it('should export lecturers with the official dosen contract', async () => {
      (prisma.lecturer.findMany as jest.Mock).mockResolvedValue([
        {
          id: '1',
          code: 'NGT',
          name: 'Dr. Nama',
          prodi: { name: 'Informatika' },
          unavailabilities: [{ day: 'MONDAY', startSlot: 1, endSlot: 12 }],
        },
      ]);

      const buffer = await service.exportLecturers({});
      const data = JSON.parse(buffer.toString());

      expect(buffer).toBeInstanceOf(Buffer);
      expect(prisma.lecturer.findMany).toHaveBeenCalled();
      expect(Object.keys(data[0])).toEqual([
        'Prodi',
        'Code',
        'Name',
        'Unavailability',
      ]);
      expect(data[0]).toEqual({
        Prodi: 'Informatika',
        Code: 'NGT',
        Name: 'Dr. Nama',
        Unavailability: '07.30 - 17.00 Monday',
      });
    });
  });

  describe('exportCourses', () => {
    it('should export courses with the import/export contract shape', async () => {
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
          courseClasses: [
            {
              className: 'IF-3A',
              sortOrder: 1,
              prodi: { name: 'Informatika' },
            },
          ],
          lecturers: [
            { position: 1, lecturer: { code: 'NGT' } },
            { position: 2, lecturer: { code: 'EXT01' } },
          ],
          rooms: [{ room: { code: 'CM-101' } }],
        },
      ]);

      const buffer = await service.exportCourses({});
      const data = JSON.parse(buffer.toString());

      expect(buffer).toBeInstanceOf(Buffer);
      expect(prisma.course.findMany).toHaveBeenCalled();
      expect(Object.keys(data[0])).toEqual([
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
      ]);
      expect(data[0]).toEqual({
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
      });
    });

    it('should export combined prodi names for shared courses from course classes', async () => {
      (prisma.course.findMany as jest.Mock).mockResolvedValue([
        {
          id: 'shared-1',
          code: 'GS13EL03',
          name: 'Bahasa Inggris',
          kelas: 'MR-1S, ES-1A',
          sks: 3,
          jenis: 'WAJIB',
          peserta: 30,
          classType: 'SORE',
          shouldOnTheLab: false,
          courseClasses: [
            {
              className: 'MR-1S',
              sortOrder: 1,
              prodi: { name: 'Manajemen Rekayasa' },
            },
            {
              className: 'ES-1A',
              sortOrder: 2,
              prodi: { name: 'Ekonomi Syariah' },
            },
            {
              className: 'ES-1B',
              sortOrder: 3,
              prodi: { name: 'Ekonomi Syariah' },
            },
          ],
          lecturers: [{ position: 1, lecturer: { code: 'MAF' } }],
          rooms: [{ room: { code: 'B2-R1' } }],
        },
      ]);

      const buffer = await service.exportCourses({});
      const data = JSON.parse(buffer.toString());

      expect(data[0]).toEqual({
        Prodi: 'Manajemen Rekayasa, Ekonomi Syariah',
        Kelas: 'MR-1S, ES-1A, ES-1B',
        Kode_Matakuliah: 'GS13EL03',
        Mata_Kuliah: 'Bahasa Inggris',
        SKS: 3,
        Jenis: 'wajib',
        Peserta: 30,
        Lecturers: 'MAF',
        Class_Type: 'sore',
        should_on_the_lab: 'no',
        rooms: 'B2-R1',
      });
    });
  });

  describe('getRoomsTemplate', () => {
    it('should return rooms template buffer with the official contract', () => {
      const buffer = service.getRoomsTemplate();
      const data = JSON.parse(buffer.toString());

      expect(buffer).toBeInstanceOf(Buffer);
      expect(Object.keys(data[0])).toEqual(['Code', 'Name', 'Type', 'Capacity', 'Location']);
      expect(data).toEqual([
        {
          Code: 'CM-101',
          Name: 'Cendekia Merdeka 101',
          Type: 'theory',
          Capacity: 40,
          Location: 'B',
        },
        {
          Code: 'Lab-1',
          Name: 'Laboratorium Multimedia 1',
          Type: 'Lab Multimedia',
          Capacity: 30,
          Location: 'A',
        },
      ]);
    });
  });

  describe('getLecturersTemplate', () => {
    it('should return lecturers template buffer using the official dosen contract', () => {
      const buffer = service.getLecturersTemplate();
      const data = JSON.parse(buffer.toString());

      expect(buffer).toBeInstanceOf(Buffer);
      expect(Object.keys(data[0])).toEqual([
        'Prodi',
        'Code',
        'Name',
        'Unavailability',
      ]);
      expect(data[0]).toEqual({
        Prodi: 'Magister Manajemen',
        Code: 'RPA',
        Name: 'Dr. Contoh Dosen',
        Unavailability:
          '18.30 - 21.00 Thursday, 18.30 - 21.00 Friday, 07.30 - 16.20 Saturday',
      });
    });
  });

  describe('getCoursesTemplate', () => {
    it('should return courses template buffer using the official column order', () => {
      const buffer = service.getCoursesTemplate();
      const data = JSON.parse(buffer.toString());

      expect(buffer).toBeInstanceOf(Buffer);
      expect(Object.keys(data[0])).toEqual([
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
      ]);
    });
  });
});
