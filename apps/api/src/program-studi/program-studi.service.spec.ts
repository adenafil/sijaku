import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { prisma } from '@sijaku/database';
import { ProgramStudiService } from './program-studi.service';

jest.mock('@sijaku/database', () => ({
  ...jest.requireActual('@sijaku/database'),
  prisma: {
    programStudi: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    lecturer: { count: jest.fn() },
    courseClass: { count: jest.fn() },
  },
}));

describe('ProgramStudiService', () => {
  let service: ProgramStudiService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ProgramStudiService],
    }).compile();

    service = module.get(ProgramStudiService);
    jest.clearAllMocks();
    (prisma.lecturer.count as jest.Mock).mockResolvedValue(0);
    (prisma.courseClass.count as jest.Mock).mockResolvedValue(0);
  });

  it('returns the lightweight selector list', async () => {
    const rows = [{ id: '1', code: 'IF', name: 'Informatika' }];
    (prisma.programStudi.findMany as jest.Mock).mockResolvedValue(rows);

    await expect(service.findAll()).resolves.toEqual(rows);
    expect(prisma.programStudi.findMany).toHaveBeenCalledWith({
      orderBy: { name: 'asc' },
    });
  });

  it('maps dependency counts for the management list', async () => {
    (prisma.programStudi.findMany as jest.Mock).mockResolvedValue([
      {
        id: '1',
        code: 'IF',
        name: 'Informatika',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
        _count: { lecturers: 3, courseClasses: 5 },
      },
    ]);

    await expect(service.findManagementList()).resolves.toEqual([
      expect.objectContaining({
        id: '1',
        usage: { lecturerCount: 3, courseClassCount: 5 },
      }),
    ]);
  });

  it('throws when a program studi cannot be found', async () => {
    (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('creates a program studi and records the actor', async () => {
    const dto = { code: 'IF', name: 'Informatika' };
    const created = { id: '1', ...dto, createdBy: 'admin-1' };
    (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.programStudi.create as jest.Mock).mockResolvedValue(created);

    await expect(service.create(dto, 'admin-1')).resolves.toEqual(created);
    expect(prisma.programStudi.create).toHaveBeenCalledWith({
      data: { ...dto, createdBy: 'admin-1' },
    });
  });

  it('rejects duplicate codes', async () => {
    (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue({ id: '1' });

    await expect(
      service.create({ code: 'IF', name: 'Informatika' }, 'admin-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('allows a name update and records the actor', async () => {
    const existing = { id: '1', code: 'IF', name: 'Informatika' };
    (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue(existing);
    (prisma.programStudi.update as jest.Mock).mockResolvedValue({
      ...existing,
      name: 'Teknik Informatika',
    });

    await service.update('1', { name: 'Teknik Informatika' }, 'admin-1');

    expect(prisma.programStudi.update).toHaveBeenCalledWith({
      where: { id: '1' },
      data: {
        code: undefined,
        name: 'Teknik Informatika',
        updatedBy: 'admin-1',
      },
    });
  });

  it('locks the code when the program studi is in use', async () => {
    (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue({
      id: '1',
      code: 'IF',
      name: 'Informatika',
    });
    (prisma.lecturer.count as jest.Mock).mockResolvedValue(2);

    await expect(
      service.update('1', { code: 'TI' }, 'admin-1'),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'PROGRAM_STUDI_CODE_LOCKED' }),
    });
    expect(prisma.programStudi.update).not.toHaveBeenCalled();
  });

  it('rejects deletion while dependencies exist', async () => {
    (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue({
      id: '1',
      code: 'IF',
      name: 'Informatika',
    });
    (prisma.courseClass.count as jest.Mock).mockResolvedValue(4);

    await expect(service.remove('1')).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'PROGRAM_STUDI_IN_USE' }),
    });
    expect(prisma.programStudi.delete).not.toHaveBeenCalled();
  });

  it('deletes an unused program studi', async () => {
    const existing = { id: '1', code: 'IF', name: 'Informatika' };
    (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue(existing);
    (prisma.programStudi.delete as jest.Mock).mockResolvedValue(existing);

    await expect(service.remove('1')).resolves.toEqual(existing);
    expect(prisma.programStudi.delete).toHaveBeenCalledWith({
      where: { id: '1' },
    });
  });
});
