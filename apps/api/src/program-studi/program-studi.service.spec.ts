import { Test, TestingModule } from '@nestjs/testing';
import { ProgramStudiService } from './program-studi.service';
import { NotFoundException } from '@nestjs/common';

// Mock the database module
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
  },
}));

import { prisma } from '@sijaku/database';

describe('ProgramStudiService', () => {
  let service: ProgramStudiService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ProgramStudiService],
    }).compile();

    service = module.get<ProgramStudiService>(ProgramStudiService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return an array of program studi', async () => {
      const mockProdi = [
        { id: '1', code: 'SI', name: 'Sistem Informasi' },
        { id: '2', code: 'TI', name: 'Teknik Informatika' },
      ];
      (prisma.programStudi.findMany as jest.Mock).mockResolvedValue(mockProdi);

      const result = await service.findAll();

      expect(result).toEqual(mockProdi);
      expect(prisma.programStudi.findMany).toHaveBeenCalledWith({
        orderBy: { name: 'asc' },
        where: { versionId: 'version-default' },
      });
    });
  });

  describe('findOne', () => {
    it('should return a program studi by id', async () => {
      const mockProdi = { id: '1', code: 'SI', name: 'Sistem Informasi' };
      (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue(
        mockProdi,
      );

      const result = await service.findOne('1');

      expect(result).toEqual(mockProdi);
      expect(prisma.programStudi.findFirst).toHaveBeenCalledWith({
        where: { id: '1', versionId: 'version-default' },
      });
    });

    it('should throw NotFoundException when program studi not found', async () => {
      (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(service.findOne('999')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByCode', () => {
    it('should return a program studi by code', async () => {
      const mockProdi = { id: '1', code: 'SI', name: 'Sistem Informasi' };
      (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue(
        mockProdi,
      );

      const result = await service.findByCode('SI');

      expect(result).toEqual(mockProdi);
      expect(prisma.programStudi.findFirst).toHaveBeenCalledWith({
        where: { code: 'SI', versionId: 'version-default' },
      });
    });

    it('should throw NotFoundException when code not found', async () => {
      (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(service.findByCode('XX')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should create a new program studi', async () => {
      const createDto = { code: 'SI', name: 'Sistem Informasi' };
      const mockProdi = { id: '1', ...createDto };
      (prisma.programStudi.create as jest.Mock).mockResolvedValue(mockProdi);

      const result = await service.create(createDto);

      expect(result).toEqual(mockProdi);
      expect(prisma.programStudi.create).toHaveBeenCalledWith({
        data: { ...createDto, versionId: 'version-default' },
      });
    });
  });

  describe('update', () => {
    it('should update a program studi', async () => {
      const updateDto = { name: 'Sistem Informasi Updated' };
      const existingProdi = { id: '1', code: 'SI', name: 'Sistem Informasi' };
      const updatedProdi = { ...existingProdi, ...updateDto };

      (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue(
        existingProdi,
      );
      (prisma.programStudi.update as jest.Mock).mockResolvedValue(updatedProdi);

      const result = await service.update('1', updateDto);

      expect(result).toEqual(updatedProdi);
      expect(prisma.programStudi.update).toHaveBeenCalledWith({
        where: { id: '1' },
        data: updateDto,
      });
    });

    it('should throw NotFoundException when updating non-existent program studi', async () => {
      (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(service.update('999', { name: 'Test' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('should delete a program studi', async () => {
      const mockProdi = { id: '1', code: 'SI', name: 'Sistem Informasi' };
      (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue(
        mockProdi,
      );
      (prisma.programStudi.delete as jest.Mock).mockResolvedValue(mockProdi);

      const result = await service.remove('1');

      expect(result).toEqual(mockProdi);
      expect(prisma.programStudi.delete).toHaveBeenCalledWith({
        where: { id: '1' },
      });
    });

    it('should throw NotFoundException when deleting non-existent program studi', async () => {
      (prisma.programStudi.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(service.remove('999')).rejects.toThrow(NotFoundException);
    });
  });
});
