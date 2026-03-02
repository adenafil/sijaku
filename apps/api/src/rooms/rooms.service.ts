import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { prisma } from '@sijaku/database';
import { CreateRoomDto, UpdateRoomDto } from './dto/room.dto';
import { generateExcelBuffer } from '../import/helpers/excel.helper';

@Injectable()
export class RoomsService {
  async findAll() {
    return prisma.room.findMany({
      include: {
        courses: {
          include: {
            course: {
              select: {
                id: true,
                code: true,
                name: true,
                kelas: true,
              },
            },
          },
        },
      },
      orderBy: { code: 'asc' },
    });
  }

  async findOne(id: string) {
    const room = await prisma.room.findUnique({
      where: { id },
      include: {
        courses: {
          include: {
            course: {
              select: {
                id: true,
                code: true,
                name: true,
                kelas: true,
                prodi: {
                  select: {
                    name: true,
                  },
                },
              },
            },
          },
          orderBy: {
            priority: 'asc',
          },
        },
      },
    });

    if (!room) {
      throw new NotFoundException(`Room with ID ${id} not found`);
    }

    return room;
  }

  async findByCode(code: string) {
    const room = await prisma.room.findUnique({
      where: { code },
      include: {
        courses: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!room) {
      throw new NotFoundException(`Room with code ${code} not found`);
    }

    return room;
  }

  async findByType(type: string) {
    return prisma.room.findMany({
      where: { type: type as 'THEORY' | 'LAB_MULTIMEDIA' },
      orderBy: { code: 'asc' },
    });
  }

  async findAvailable(minCapacity?: number) {
    const where: { isActive: boolean; capacity?: { gte: number } } = {
      isActive: true,
    };

    if (minCapacity) {
      where.capacity = { gte: minCapacity };
    }

    return prisma.room.findMany({
      where,
      orderBy: [{ type: 'asc' }, { capacity: 'asc' }, { code: 'asc' }],
    });
  }

  async create(data: CreateRoomDto) {
    const existing = await prisma.room.findUnique({
      where: { code: data.code },
    });

    if (existing) {
      throw new ConflictException(`Room with code ${data.code} already exists`);
    }

    return prisma.room.create({
      data: {
        ...data,
        type: data.type ?? 'THEORY',
        isActive: data.isActive ?? true,
      },
    });
  }

  async update(id: string, data: UpdateRoomDto) {
    await this.findOne(id);

    if (data.code) {
      const existing = await prisma.room.findFirst({
        where: {
          code: data.code,
          NOT: { id },
        },
      });

      if (existing) {
        throw new ConflictException(
          `Room with code ${data.code} already exists`,
        );
      }
    }

    return prisma.room.update({
      where: { id },
      data,
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return prisma.room.delete({ where: { id } });
  }

  async toggleActive(id: string) {
    const room = await this.findOne(id);

    return prisma.room.update({
      where: { id },
      data: { isActive: !room.isActive },
    });
  }

  async getSchedules(id: string) {
    await this.findOne(id);

    return prisma.scheduleEntry.findMany({
      where: { roomId: id },
      include: {
        course: {
          select: {
            id: true,
            code: true,
            name: true,
            kelas: true,
            prodi: {
              select: {
                name: true,
              },
            },
          },
        },
        lecturer: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
      orderBy: [{ day: 'asc' }, { startSlot: 'asc' }],
    });
  }

  async exportToExcel(): Promise<Buffer> {
    const rooms = await this.findAll();
    
    const data = rooms.map((room) => ({
      code: room.code,
      name: room.name,
      type: room.type,
      capacity: room.capacity,
      isActive: room.isActive ? 'yes' : 'no',
      courses: room.courses?.map((c) => c.course.code).join(', ') || '',
    }));

    return generateExcelBuffer(data, 'Rooms Backup');
  }
}
