import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator';
import {
  OptimizationController,
  PublicTimetableController,
} from './optimization.controller';

describe('PublicTimetableController', () => {
  it('marks only the public viewer as unauthenticated and sends hardened inline PDF headers', async () => {
    const service = {
      getPublicTimetable: jest.fn().mockResolvedValue({
        buffer: Buffer.from('pdf'),
        filename: 'timetable-classes-2026-07-25.pdf',
      }),
    };
    const controller = new PublicTimetableController(service as any);
    const response = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };

    expect(
      Reflect.getMetadata(
        IS_PUBLIC_KEY,
        PublicTimetableController.prototype.view,
      ),
    ).toBe(true);

    await controller.view('a'.repeat(43), response as any);

    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'inline; filename="timetable-classes-2026-07-25.pdf"',
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'private, no-store',
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'X-Robots-Tag',
      'noindex, nofollow, noarchive',
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'Referrer-Policy',
      'no-referrer',
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'X-Content-Type-Options',
      'nosniff',
    );
    expect(response.send).toHaveBeenCalledWith(Buffer.from('pdf'));
  });

  it('does not mark internal timetable share endpoints as public', () => {
    expect(
      Reflect.getMetadata(
        IS_PUBLIC_KEY,
        OptimizationController.prototype.createTimetableShare,
      ),
    ).toBeUndefined();
    expect(
      Reflect.getMetadata(
        IS_PUBLIC_KEY,
        OptimizationController.prototype.listTimetableShares,
      ),
    ).toBeUndefined();
    expect(
      Reflect.getMetadata(
        IS_PUBLIC_KEY,
        OptimizationController.prototype.updateTimetableSharePdf,
      ),
    ).toBeUndefined();
    expect(
      Reflect.getMetadata(
        IS_PUBLIC_KEY,
        OptimizationController.prototype.revokeTimetableShare,
      ),
    ).toBeUndefined();
    expect(
      Reflect.getMetadata(
        IS_PUBLIC_KEY,
        OptimizationController.prototype.deleteTimetableShare,
      ),
    ).toBeUndefined();
  });
});
