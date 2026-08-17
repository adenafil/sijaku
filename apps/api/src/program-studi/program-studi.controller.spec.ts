import { Test, TestingModule } from '@nestjs/testing';
import { ProgramStudiController } from './program-studi.controller';
import { ProgramStudiService } from './program-studi.service';
import {
  CreateProgramStudiDto,
  UpdateProgramStudiDto,
} from './dto/program-studi.dto';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';

describe('ProgramStudiController', () => {
  let controller: ProgramStudiController;
  let service: ProgramStudiService;

  const mockProgramStudiService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    findManagementList: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProgramStudiController],
      providers: [
        {
          provide: ProgramStudiService,
          useValue: mockProgramStudiService,
        },
      ],
    }).compile();

    controller = module.get<ProgramStudiController>(ProgramStudiController);
    service = module.get<ProgramStudiService>(ProgramStudiService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should return an array of program studi', async () => {
      const mockProdi = [
        { id: '1', code: 'SI', name: 'Sistem Informasi' },
        { id: '2', code: 'TI', name: 'Teknik Informatika' },
      ];
      mockProgramStudiService.findAll.mockResolvedValue(mockProdi);

      const result = await controller.findAll();

      expect(result).toEqual(mockProdi);
      expect(service.findAll).toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return a program studi by id', async () => {
      const mockProdi = { id: '1', code: 'SI', name: 'Sistem Informasi' };
      mockProgramStudiService.findOne.mockResolvedValue(mockProdi);

      const result = await controller.findOne('1');

      expect(result).toEqual(mockProdi);
      expect(service.findOne).toHaveBeenCalledWith('1');
    });
  });

  describe('create', () => {
    it('should create a new program studi', async () => {
      const createDto: CreateProgramStudiDto = {
        code: 'SI',
        name: 'Sistem Informasi',
      };
      const mockProdi = { id: '1', ...createDto };
      mockProgramStudiService.create.mockResolvedValue(mockProdi);

      const result = await controller.create(
        { id: 'admin-1' } as any,
        createDto,
      );

      expect(result).toEqual(mockProdi);
      expect(service.create).toHaveBeenCalledWith(createDto, 'admin-1');
    });
  });

  describe('update', () => {
    it('should update a program studi', async () => {
      const updateDto: UpdateProgramStudiDto = {
        name: 'Sistem Informasi Updated',
      };
      const mockProdi = {
        id: '1',
        code: 'SI',
        name: 'Sistem Informasi Updated',
      };
      mockProgramStudiService.update.mockResolvedValue(mockProdi);

      const result = await controller.update(
        { id: 'admin-1' } as any,
        '1',
        updateDto,
      );

      expect(result).toEqual(mockProdi);
      expect(service.update).toHaveBeenCalledWith('1', updateDto, 'admin-1');
    });
  });

  describe('remove', () => {
    it('should delete a program studi', async () => {
      mockProgramStudiService.remove.mockResolvedValue(undefined);

      await controller.remove('1');

      expect(service.remove).toHaveBeenCalledWith('1');
    });
  });

  it('protects management mutations with the admin role', () => {
    expect(
      Reflect.getMetadata(ROLES_KEY, controller.findManagementList),
    ).toEqual(['admin']);
    expect(Reflect.getMetadata(ROLES_KEY, controller.create)).toEqual([
      'admin',
    ]);
    expect(Reflect.getMetadata(ROLES_KEY, controller.update)).toEqual([
      'admin',
    ]);
    expect(Reflect.getMetadata(ROLES_KEY, controller.remove)).toEqual([
      'admin',
    ]);
  });
});
