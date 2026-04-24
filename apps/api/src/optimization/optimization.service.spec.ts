import { OptimizationStatus, SemesterType } from '@prisma/client';
import { OptimizationService } from './optimization.service';
import { renderTimetablePdfHtml } from './pdf/timetable-pdf.renderer';
import { chromium } from 'playwright';

jest.mock('./pdf/timetable-pdf.renderer', () => ({
  renderTimetablePdfHtml: jest.fn(() => '<html><body>pdf</body></html>'),
}));

jest.mock('playwright', () => ({
  chromium: {
    launch: jest.fn(),
  },
}));

describe('OptimizationService', () => {
  const mockSettingsService = {
    getGeneralSettings: jest.fn(),
  };
  const mockActivityLogService = {
    logActivity: jest.fn(),
  };

  let service: OptimizationService;

  beforeEach(() => {
    service = new OptimizationService(
      {} as any,
      mockSettingsService as any,
      mockActivityLogService as any,
    );
    jest.clearAllMocks();
    mockSettingsService.getGeneralSettings.mockResolvedValue({
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      semesterLabel: 'Semester Ganjil 2026/2027',
      pdfTitle: 'Jadwal Perkuliahan TA 2026-2027 Ganjil',
    });
  });

  it('should use pdfTitle from settings when exporting timetable pdf', async () => {
    const mockPage = {
      setContent: jest.fn(),
      pdf: jest.fn().mockResolvedValue(Buffer.from('pdf')),
    };
    const mockBrowser = {
      newPage: jest.fn().mockResolvedValue(mockPage),
      close: jest.fn(),
    };

    (chromium.launch as jest.Mock).mockResolvedValue(mockBrowser);

    jest.spyOn(service, 'findOne').mockResolvedValue({
      id: 'opt-1',
      name: 'Optimization 1',
      status: OptimizationStatus.COMPLETED,
      scheduleEntries: [
        {
          day: 'MONDAY',
          startSlot: 1,
          duration: 2,
          startTime: '07:30',
          endTime: '09:10',
          lecturer: { id: 'lect-1', code: 'DSN01', name: 'Dosen 1' },
          room: { code: 'R101' },
          course: {
            kelas: 'IF-1A',
            code: 'IF101',
            name: 'Algoritma',
            lecturers: [],
          },
        },
      ],
    } as any);

    const result = await service.exportTimetablePdf('opt-1');

    expect(mockSettingsService.getGeneralSettings).toHaveBeenCalled();
    expect(renderTimetablePdfHtml).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Jadwal Perkuliahan TA 2026-2027 Ganjil',
      }),
    );
    expect(result.buffer).toEqual(Buffer.from('pdf'));
    expect(result.filename).toMatch(/^timetable-opt-1-\d{4}-\d{2}-\d{2}\.pdf$/);
  });
});
