import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { prisma } from '@sijaku/database';
import { Prisma } from '@sijaku/database';
import { CreateRoomDto, UpdateRoomDto } from './dto/room.dto';
import { generateExcelBuffer } from '../import/helpers/excel.helper';
import { createPaginatedResponse, calculateSkip } from '../common/helpers/pagination.helper';
import { PaginationQueryDto, PaginatedResponse } from '../common/dto/pagination.dto';
import { getOrCreateActiveAcademicVersionId } from '../settings/settings-version.helper';

const roomListInclude = {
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
} satisfies Prisma.RoomInclude;

type RoomListItem = Prisma.RoomGetPayload<{
  include: typeof roomListInclude;
}>;

@Injectable()
export class RoomsService {
  async findAll(
    query?: PaginationQueryDto,
  ): Promise<PaginatedResponse<RoomListItem>> {
    const versionId = await getOrCreateActiveAcademicVersionId();
    const page = query?.page || 1;
    const limit = query?.limit || 25;
    const skip = calculateSkip(page, limit);

    const where: Prisma.RoomWhereInput = { versionId };

    if (query?.search) {
      where.OR = [
        { name: { contains: query.search } },
        { code: { contains: query.search } },
      ];
    }

    const [data, total] = await Promise.all([
      prisma.room.findMany({
        where,
        skip,
        take: limit,
        include: roomListInclude,
        orderBy: { code: 'asc' },
      }),
      prisma.room.count({ where }),
    ]);

    return createPaginatedResponse(data, total, page, limit);
  }

  async findOne(id: string) {
    const versionId = await getOrCreateActiveAcademicVersionId();

    const room = await prisma.room.findFirst({
      where: { id, versionId },
      include: {
        courses: {
          include: {
            course: {
              select: {
                id: true,
                code: true,
                name: true,
                kelas: true,
                courseClasses: {
                  select: {
                    className: true,
                    prodi: {
                      select: {
                        name: true,
                      },
                    },
                  },
                },
              },
            },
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
    const versionId = await getOrCreateActiveAcademicVersionId();

    const room = await prisma.room.findFirst({
      where: { versionId, code },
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
    const versionId = await getOrCreateActiveAcademicVersionId();

    return prisma.room.findMany({
      where: { versionId, type: type as 'THEORY' | 'LAB_MULTIMEDIA' },
      orderBy: { code: 'asc' },
    });
  }

  async findAvailable(minCapacity?: number) {
    const versionId = await getOrCreateActiveAcademicVersionId();
    const where: { versionId: string; isActive: boolean; capacity?: { gte: number } } = {
      versionId,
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
    const versionId = await getOrCreateActiveAcademicVersionId();

    const existing = await prisma.room.findFirst({
      where: { versionId, code: data.code },
    });

    if (existing) {
      throw new ConflictException(`Room with code ${data.code} already exists`);
    }

    return prisma.room.create({
      data: {
        versionId,
        ...data,
        type: data.type ?? 'THEORY',
        isActive: data.isActive ?? true,
      },
    });
  }

  async update(id: string, data: UpdateRoomDto) {
    await this.findOne(id);

    if (data.code) {
      const versionId = await getOrCreateActiveAcademicVersionId();
      const existing = await prisma.room.findFirst({
        where: {
          versionId,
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

  async bulkDelete(ids: string[]): Promise<Prisma.BatchPayload> {
    const versionId = await getOrCreateActiveAcademicVersionId();

    return prisma.room.deleteMany({
      where: { id: { in: ids }, versionId },
    });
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
            courseClasses: {
              select: {
                className: true,
                prodi: {
                  select: {
                    name: true,
                  },
                },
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
    const response = await this.findAll({ page: 1, limit: 10000 });
    const rooms = response.data;

    const data = rooms.map((room) => ({
      code: room.code,
      name: room.name,
      location: room.location,
      type: room.type,
      capacity: room.capacity,
      isActive: room.isActive ? 'yes' : 'no',
      courses: room.courses?.map((c) => c.course.code).join(', ') || '',
    }));

    return generateExcelBuffer(data, 'Rooms Backup');
  }
}
