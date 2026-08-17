jest.mock('@sijaku/database', () => ({
  ...jest.requireActual('@sijaku/database'),
  prisma: {
    course: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    lecturer: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    room: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    programStudi: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
  },
}));

import { ActivityType } from '@sijaku/database';
import { prisma } from '@sijaku/database';
import { ActivityLogMiddleware } from './activity-log.middleware';

describe('ActivityLogMiddleware', () => {
  const logActivity = jest.fn();
  let middleware: ActivityLogMiddleware;

  const course = {
    id: 'course-1',
    code: 'IF101',
    name: 'Algoritma',
    kelas: 'A',
    sks: 3,
    prodi: { id: 'prodi-1', code: 'IF', name: 'Informatika' },
    lecturers: [],
  };

  beforeEach(() => {
    middleware = new ActivityLogMiddleware({ logActivity } as any);
    jest.clearAllMocks();
    logActivity.mockResolvedValue(undefined);
  });

  async function runRequest(
    path: string,
    method: string,
    body?: Record<string, unknown>,
  ) {
    let finishHandler: (() => void) | undefined;
    const req = {
      method,
      path,
      params: {},
      body,
      session: { user: { id: 'user-1', name: 'Admin' } },
    } as any;
    const res = {
      statusCode: 200,
      on: jest.fn((event: string, handler: () => void) => {
        if (event === 'finish') finishHandler = handler;
        return res;
      }),
    } as any;
    const next = jest.fn();

    await middleware.use(req, res, next);
    finishHandler?.();
    await new Promise((resolve) => setImmediate(resolve));

    return { next, res };
  }

  it('resolves DELETE /courses/:id from path when params are empty', async () => {
    (prisma.course.findUnique as jest.Mock).mockResolvedValue(course);

    await runRequest('/courses/course-1', 'DELETE');

    expect(prisma.course.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'course-1' } }),
    );
    expect(logActivity).toHaveBeenCalledWith(
      'user-1',
      ActivityType.COURSE_DELETED,
      expect.stringContaining('Course deleted'),
      expect.objectContaining({
        entityType: 'course',
        entityId: 'course-1',
        action: 'delete',
      }),
    );
  });

  it('resolves PUT /courses/:id from path for the updated entity lookup', async () => {
    (prisma.course.findUnique as jest.Mock).mockResolvedValue(course);
    (prisma.course.findFirst as jest.Mock).mockResolvedValue({
      ...course,
      name: 'Algoritma Lanjut',
    });

    await runRequest('/courses/course-1', 'PUT', { name: 'Algoritma Lanjut' });

    expect(prisma.course.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'course-1' } }),
    );
    expect(logActivity).toHaveBeenCalledWith(
      'user-1',
      ActivityType.COURSE_UPDATED,
      expect.stringContaining('Course updated'),
      expect.objectContaining({ entityId: 'course-1', action: 'update' }),
    );
  });

  it('resolves /api/courses/:id from path', async () => {
    (prisma.course.findUnique as jest.Mock).mockResolvedValue(course);

    await runRequest('/api/courses/course-1', 'DELETE');

    expect(prisma.course.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'course-1' } }),
    );
    expect(logActivity).toHaveBeenCalledWith(
      'user-1',
      ActivityType.COURSE_DELETED,
      expect.any(String),
      expect.objectContaining({ entityId: 'course-1' }),
    );
  });

  it('ignores nested course paths as before', async () => {
    const { next, res } = await runRequest(
      '/courses/course-1/lecturers/lecturer-1',
      'DELETE',
    );

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.on).not.toHaveBeenCalled();
    expect(prisma.course.findUnique).not.toHaveBeenCalled();
    expect(logActivity).not.toHaveBeenCalled();
  });

  it('logs a normalized program studi create request', async () => {
    (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue({
      id: 'prodi-1',
      code: 'IF',
      name: 'Informatika',
    });

    await runRequest('/program-studi', 'POST', {
      code: ' if ',
      name: 'Informatika',
    });

    expect(prisma.programStudi.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { code: 'IF' } }),
    );
    expect(logActivity).toHaveBeenCalledWith(
      'user-1',
      ActivityType.PROGRAM_STUDI_CREATED,
      expect.stringContaining('Program Studi created'),
      expect.objectContaining({
        entityType: 'programStudi',
        entityId: 'prodi-1',
      }),
    );
  });
});
