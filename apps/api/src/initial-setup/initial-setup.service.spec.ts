import { ConflictException } from '@nestjs/common';
import { InitialSetupService } from './initial-setup.service';
import { ClaimInitialAdminDto } from './dto/initial-setup.dto';

jest.mock('@sijaku/database', () => ({
  Prisma: {
    TransactionIsolationLevel: { Serializable: 'Serializable' },
  },
  SemesterType: { GANJIL: 'GANJIL', GENAP: 'GENAP' },
  prisma: {
    appSetting: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    user: {
      count: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    session: { deleteMany: jest.fn() },
    $transaction: jest.fn(),
  },
}));

jest.mock('../auth/auth', () => ({ initAuth: jest.fn() }));

import { prisma } from '@sijaku/database';
import { initAuth } from '../auth/auth';

describe('InitialSetupService', () => {
  const service = new InitialSetupService();

  beforeEach(() => jest.clearAllMocks());

  it('reports an unclaimed fresh installation with the editable UISI template', async () => {
    (prisma.appSetting.findUnique as jest.Mock).mockResolvedValue({
      setupClaimedAt: null,
      setupCompletedAt: null,
    });
    (prisma.user.count as jest.Mock).mockResolvedValue(0);

    await expect(service.getStatus()).resolves.toEqual(
      expect.objectContaining({
        phase: 'UNCLAIMED',
        requiresAuthentication: false,
        templateProgramStudis: expect.arrayContaining([
          { code: 'IF', name: 'Informatika' },
          { code: 'SI', name: 'Sistem Informasi' },
        ]),
      }),
    );
  });

  it('requires authentication when an admin has claimed an unfinished setup', async () => {
    (prisma.appSetting.findUnique as jest.Mock).mockResolvedValue({
      setupClaimedAt: new Date(),
      setupCompletedAt: null,
    });
    (prisma.user.count as jest.Mock).mockResolvedValue(1);

    await expect(service.getStatus()).resolves.toMatchObject({
      phase: 'IN_PROGRESS',
      requiresAuthentication: true,
    });
  });

  it('rejects a second first-admin claim before calling Better Auth', async () => {
    (prisma.user.count as jest.Mock).mockResolvedValue(0);
    (prisma.appSetting.updateMany as jest.Mock).mockResolvedValue({ count: 0 });

    await expect(
      service.claimAdmin({
        name: 'Admin',
        email: 'admin@example.com',
        password: 'very-secure-password',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('converts a transformed DTO instance to a plain Better Auth body', async () => {
    const dto = Object.assign(new ClaimInitialAdminDto(), {
      name: 'Admin SIJAKU',
      email: 'admin@example.com',
      password: 'very-secure-password',
    });
    const signUpEmail = jest.fn().mockResolvedValue({
      headers: new Headers(),
      response: {
        user: { id: 'admin-1', name: dto.name, email: dto.email },
      },
    });
    const signInHeaders = new Headers({ 'set-cookie': 'session=abc' });
    const signInEmail = jest.fn().mockResolvedValue({
      headers: signInHeaders,
      response: {
        user: { id: 'admin-1', name: dto.name, email: dto.email },
      },
    });

    (prisma.user.count as jest.Mock).mockResolvedValue(0);
    (prisma.appSetting.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
    (prisma.user.update as jest.Mock).mockResolvedValue({ id: 'admin-1' });
    (prisma.session.deleteMany as jest.Mock).mockResolvedValue({ count: 1 });
    (initAuth as jest.Mock).mockResolvedValue({
      api: { signUpEmail, signInEmail },
    });

    await expect(service.claimAdmin(dto)).resolves.toMatchObject({
      headers: signInHeaders,
      user: { id: 'admin-1', role: 'admin' },
    });

    const body = signUpEmail.mock.calls[0][0].body;
    expect(body).toEqual({
      name: dto.name,
      email: dto.email,
      password: dto.password,
    });
    expect(Object.getPrototypeOf(body)).toBe(Object.prototype);
    expect(body).not.toBe(dto);
  });

  it('releases the claim lock when Better Auth rejects the request', async () => {
    const authError = new Error('Better Auth validation failed');
    (prisma.user.count as jest.Mock).mockResolvedValue(0);
    (prisma.appSetting.updateMany as jest.Mock)
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 });
    (initAuth as jest.Mock).mockResolvedValue({
      api: { signUpEmail: jest.fn().mockRejectedValue(authError) },
    });

    await expect(
      service.claimAdmin({
        name: 'Admin',
        email: 'admin@example.com',
        password: 'very-secure-password',
      }),
    ).rejects.toBe(authError);

    expect(prisma.appSetting.updateMany).toHaveBeenLastCalledWith({
      where: {
        id: 'general',
        setupClaimedAt: expect.any(Date),
      },
      data: { setupClaimedAt: null },
    });
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });
});
