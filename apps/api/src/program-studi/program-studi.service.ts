import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@sijaku/database';
import {
  CreateProgramStudiDto,
  UpdateProgramStudiDto,
} from './dto/program-studi.dto';

@Injectable()
export class ProgramStudiService {
  async findAll() {
    return prisma.programStudi.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const programStudi = await prisma.programStudi.findUnique({
      where: { id },
    });

    if (!programStudi) {
      throw new NotFoundException(`Program Studi with ID ${id} not found`);
    }

    return programStudi;
  }

  async findByCode(code: string) {
    const programStudi = await prisma.programStudi.findUnique({
      where: { code },
    });

    if (!programStudi) {
      throw new NotFoundException(`Program Studi with code ${code} not found`);
    }

    return programStudi;
  }

  async create(data: CreateProgramStudiDto) {
    return prisma.programStudi.create({
      data: {
        code: data.code,
        name: data.name,
      },
    });
  }

  async update(id: string, data: UpdateProgramStudiDto) {
    await this.findOne(id);

    return prisma.programStudi.update({
      where: { id },
      data: {
        code: data.code,
        name: data.name,
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);

    return prisma.programStudi.delete({
      where: { id },
    });
  }

  async getCourses(id: string) {
    await this.findOne(id);

    return prisma.course.findMany({
      where: { prodiId: id },
      include: {
        lecturers: {
          include: {
            lecturer: {
              select: {
                id: true,
                code: true,
                name: true,
              },
            },
          },
        },
        rooms: {
          include: {
            room: {
              select: {
                id: true,
                code: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: [{ code: 'asc' }, { kelas: 'asc' }],
    });
  }

  async getLecturers(id: string) {
    await this.findOne(id);

    return prisma.lecturer.findMany({
      where: { prodiId: id },
      select: {
        id: true,
        code: true,
        name: true,
        transitTime: true,
        maxDailyPeriods: true,
        preferredRoom: true,
        _count: {
          select: {
            courses: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }
}
