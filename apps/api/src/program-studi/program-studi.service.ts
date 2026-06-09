import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@sijaku/database';
import {
  CreateProgramStudiDto,
  UpdateProgramStudiDto,
} from './dto/program-studi.dto';
import { getOrCreateActiveAcademicVersionId } from '../settings/settings-version.helper';

@Injectable()
export class ProgramStudiService {
  async findAll() {
    const versionId = await getOrCreateActiveAcademicVersionId();

    return prisma.programStudi.findMany({
      where: { versionId },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const versionId = await getOrCreateActiveAcademicVersionId();

    const programStudi = await prisma.programStudi.findFirst({
      where: { id, versionId },
    });

    if (!programStudi) {
      throw new NotFoundException(`Program Studi with ID ${id} not found`);
    }

    return programStudi;
  }

  async findByCode(code: string) {
    const versionId = await getOrCreateActiveAcademicVersionId();

    const programStudi = await prisma.programStudi.findFirst({
      where: { versionId, code },
    });

    if (!programStudi) {
      throw new NotFoundException(`Program Studi with code ${code} not found`);
    }

    return programStudi;
  }

  async create(data: CreateProgramStudiDto) {
    const versionId = await getOrCreateActiveAcademicVersionId();

    return prisma.programStudi.create({
      data: {
        versionId,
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

    const versionId = await getOrCreateActiveAcademicVersionId();

    return prisma.course.findMany({
      where: {
        versionId,
        courseClasses: {
          some: {
            prodiId: id,
          },
        },
      } as any,
      include: {
        courseClasses: {
          include: {
            prodi: true,
          },
        },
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

    const versionId = await getOrCreateActiveAcademicVersionId();

    return prisma.lecturer.findMany({
      where: { versionId, prodiId: id },
      select: {
        id: true,
        code: true,
        name: true,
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
