import { BadRequestException, ConflictException } from '@nestjs/common';
import { UsersService } from './users.service';

jest.mock('@sijaku/database', () => ({
  ...jest.requireActual('@sijaku/database'),
  prisma: {
    user: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    session: { deleteMany: jest.fn() },
    $transaction: jest.fn(async (callback) =>
      callback((jest.requireMock('@sijaku/database') as any).prisma),
    ),
  },
}));

jest.mock('../auth/auth', () => ({
  auth: {
    api: {
      createUser: jest.fn(),
      setUserPassword: jest.fn(),
    },
  },
}));

import { prisma } from '@sijaku/database';

describe('UsersService', () => {
  const logActivity = jest.fn();
  const service = new UsersService({ logActivity } as any);
  const actor = {
    id: 'admin-1',
    name: 'Primary Admin',
    headers: new Headers(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    logActivity.mockResolvedValue(undefined);
  });

  it('prevents an admin from deactivating their own account', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.edu',
      role: 'admin',
      banned: false,
    });

    await expect(
      service.updateStatus('admin-1', false, undefined, actor),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('prevents removal of the final active admin', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: 'admin-2',
      email: 'other-admin@example.edu',
      role: 'admin',
      banned: false,
    });
    (prisma.user.count as jest.Mock).mockResolvedValue(0);

    await expect(
      service.updateRole('admin-2', 'user', actor),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('revokes sessions after a role change', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: 'operator-1',
      email: 'operator@example.edu',
      role: 'user',
      banned: false,
    });
    (prisma.user.update as jest.Mock).mockResolvedValue({
      id: 'operator-1',
      email: 'operator@example.edu',
      role: 'admin',
      banned: false,
      updatedAt: new Date(),
    });

    await service.updateRole('operator-1', 'admin', actor);

    expect(prisma.session.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'operator-1' },
    });
  });
});
