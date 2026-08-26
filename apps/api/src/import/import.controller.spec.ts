import { Test, TestingModule } from '@nestjs/testing';
import { ImportController } from './import.controller';
import { ImportService } from './import.service';
import { BadRequestException } from '@nestjs/common';

describe('ImportController', () => {
  let controller: ImportController;
  let service: ImportService;

  const mockImportService = {
    importCourses: jest.fn(),
    importLecturers: jest.fn(),
    importRooms: jest.fn(),
    exportCourses: jest.fn(),
    exportLecturers: jest.fn(),
    exportRooms: jest.fn(),
    getCoursesTemplate: jest.fn(),
    getLecturersTemplate: jest.fn(),
    getRoomsTemplate: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ImportController],
      providers: [
        {
          provide: ImportService,
          useValue: mockImportService,
        },
      ],
    }).compile();

    controller = module.get<ImportController>(ImportController);
    service = module.get<ImportService>(ImportService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('importCourses', () => {
    it('should import courses successfully', async () => {
      const mockFile = {
        buffer: Buffer.from('mock'),
        originalname: 'courses.xlsx',
      } as Express.Multer.File;

      const mockResult = {
        totalRows: 10,
        imported: 10,
        updated: 0,
        failed: 0,
        skipped: 0,
        errors: [],
      };

      mockImportService.importCourses.mockResolvedValue(mockResult);

      const result = await controller.importCourses(mockFile, {
        overwrite: false,
      });

      expect(result.success).toBe(true);
      expect(result.stats.imported).toBe(10);
      expect(service.importCourses).toHaveBeenCalledWith(
        mockFile.buffer,
        false,
      );
    });

    it('should throw BadRequestException when file is missing', async () => {
      await expect(
        controller.importCourses(undefined as any, { overwrite: false }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid file type', async () => {
      const mockFile = {
        buffer: Buffer.from('mock'),
        originalname: 'courses.pdf',
      } as Express.Multer.File;

      await expect(
        controller.importCourses(mockFile, { overwrite: false }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should include errors in response when import has failures', async () => {
      const mockFile = {
        buffer: Buffer.from('mock'),
        originalname: 'courses.xlsx',
      } as Express.Multer.File;

      const mockResult = {
        totalRows: 10,
        imported: 8,
        updated: 0,
        failed: 2,
        skipped: 0,
        errors: [
          { row: 3, type: 'failed' as const, message: 'Invalid data' },
          { row: 5, type: 'failed' as const, message: 'Missing field' },
        ],
      };

      mockImportService.importCourses.mockResolvedValue(mockResult);

      const result = await controller.importCourses(mockFile, {
        overwrite: false,
      });

      expect(result.success).toBe(false);
      expect(result.errors).toHaveLength(2);
    });
  });

  describe('importLecturers', () => {
    it('should import lecturers successfully', async () => {
      const mockFile = {
        buffer: Buffer.from('mock'),
        originalname: 'lecturers.xlsx',
      } as Express.Multer.File;

      const mockResult = {
        totalRows: 5,
        imported: 5,
        updated: 0,
        failed: 0,
        skipped: 0,
        errors: [],
      };

      mockImportService.importLecturers.mockResolvedValue(mockResult);

      const result = await controller.importLecturers(mockFile, {
        overwrite: false,
      });

      expect(result.success).toBe(true);
      expect(result.stats.imported).toBe(5);
    });

    it('should throw BadRequestException when file is missing', async () => {
      await expect(
        controller.importLecturers(undefined as any, { overwrite: false }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('importRooms', () => {
    it('should import rooms successfully', async () => {
      const mockFile = {
        buffer: Buffer.from('mock'),
        originalname: 'rooms.xlsx',
      } as Express.Multer.File;

      const mockResult = {
        totalRows: 3,
        imported: 3,
        updated: 0,
        failed: 0,
        skipped: 0,
        errors: [],
      };

      mockImportService.importRooms.mockResolvedValue(mockResult);

      const result = await controller.importRooms(mockFile, {
        overwrite: false,
      });

      expect(result.success).toBe(true);
      expect(result.stats.imported).toBe(3);
    });

    it('should throw BadRequestException when file is missing', async () => {
      await expect(
        controller.importRooms(undefined as any, { overwrite: false }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('exportCourses', () => {
    it('should export courses', async () => {
      const mockBuffer = Buffer.from('excel data');
      const mockRes = {
        setHeader: jest.fn(),
        send: jest.fn(),
      };

      mockImportService.exportCourses.mockResolvedValue(mockBuffer);

      await controller.exportCourses({}, mockRes as any);

      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'Content-Disposition',
        expect.stringContaining('courses_'),
      );
      expect(mockRes.send).toHaveBeenCalledWith(mockBuffer);
    });

    it('should filter by prodiId', async () => {
      const mockBuffer = Buffer.from('excel data');
      const mockRes = {
        setHeader: jest.fn(),
        send: jest.fn(),
      };

      mockImportService.exportCourses.mockResolvedValue(mockBuffer);

      await controller.exportCourses({ prodiId: '123' }, mockRes as any);

      expect(service.exportCourses).toHaveBeenCalledWith({ prodiId: '123' });
    });
  });

  describe('exportLecturers', () => {
    it('should export lecturers', async () => {
      const mockBuffer = Buffer.from('excel data');
      const mockRes = {
        setHeader: jest.fn(),
        send: jest.fn(),
      };

      mockImportService.exportLecturers.mockResolvedValue(mockBuffer);

      await controller.exportLecturers({}, mockRes as any);

      expect(mockRes.send).toHaveBeenCalledWith(mockBuffer);
    });
  });

  describe('exportRooms', () => {
    it('should export rooms', async () => {
      const mockBuffer = Buffer.from('excel data');
      const mockRes = {
        setHeader: jest.fn(),
        send: jest.fn(),
      };

      mockImportService.exportRooms.mockResolvedValue(mockBuffer);

      await controller.exportRooms({}, mockRes as any);

      expect(mockRes.send).toHaveBeenCalledWith(mockBuffer);
    });

    it('should filter by roomType', async () => {
      const mockBuffer = Buffer.from('excel data');
      const mockRes = {
        setHeader: jest.fn(),
        send: jest.fn(),
      };

      mockImportService.exportRooms.mockResolvedValue(mockBuffer);

      await controller.exportRooms({ roomType: 'THEORY' }, mockRes as any);

      expect(service.exportRooms).toHaveBeenCalledWith({ roomType: 'THEORY' });
    });
  });

  describe('getCoursesTemplate', () => {
    it('should return courses template', () => {
      const mockBuffer = Buffer.from('template');
      const mockRes = {
        setHeader: jest.fn(),
        send: jest.fn(),
      };

      mockImportService.getCoursesTemplate.mockReturnValue(mockBuffer);

      controller.getCoursesTemplate(mockRes as any);

      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'Content-Disposition',
        'attachment; filename="courses_template.xlsx"',
      );
      expect(mockRes.send).toHaveBeenCalledWith(mockBuffer);
    });
  });

  describe('getLecturersTemplate', () => {
    it('should return lecturers template', () => {
      const mockBuffer = Buffer.from('template');
      const mockRes = {
        setHeader: jest.fn(),
        send: jest.fn(),
      };

      mockImportService.getLecturersTemplate.mockReturnValue(mockBuffer);

      controller.getLecturersTemplate(mockRes as any);

      expect(mockRes.send).toHaveBeenCalledWith(mockBuffer);
    });
  });

  describe('getRoomsTemplate', () => {
    it('should return rooms template', () => {
      const mockBuffer = Buffer.from('template');
      const mockRes = {
        setHeader: jest.fn(),
        send: jest.fn(),
      };

      mockImportService.getRoomsTemplate.mockReturnValue(mockBuffer);

      controller.getRoomsTemplate(mockRes as any);

      expect(mockRes.send).toHaveBeenCalledWith(mockBuffer);
    });
  });
});
