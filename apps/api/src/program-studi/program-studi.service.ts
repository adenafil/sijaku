import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, prisma } from '@sijaku/database';
import {
  CreateProgramStudiDto,
  UpdateProgramStudiDto,
} from './dto/program-studi.dto';
import { getOrCreateActiveAcademicVersionId } from '../settings/settings-version.helper';

@Injectable()
export class ProgramStudiService {
  async findAll() {
    return prisma.programStudi.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const programStudi = await prisma.programStudi.findFirst({
      where: { id },
    });

    if (!programStudi) {
      throw new NotFoundException(`Program Studi with ID ${id} not found`);
    }

    return programStudi;
  }

  async findManagementList() {
    const items = await prisma.programStudi.findMany({
      select: {
        id: true,
        code: true,
        name: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            lecturers: true,
            courseClasses: true,
          },
        },
      },
      orderBy: [{ name: 'asc' }, { code: 'asc' }],
    });

    return items.map(({ _count, ...item }) => ({
      ...item,
      usage: {
        lecturerCount: _count.lecturers,
        courseClassCount: _count.courseClasses,
      },
    }));
  }

  async findByCode(code: string) {
    const programStudi = await prisma.programStudi.findFirst({
      where: { code },
    });

    if (!programStudi) {
      throw new NotFoundException(`Program Studi with code ${code} not found`);
    }

    return programStudi;
  }

  async create(data: CreateProgramStudiDto, actorId: string) {
    await this.ensureCodeAvailable(data.code);

    try {
      return await prisma.programStudi.create({
        data: {
          code: data.code,
          name: data.name,
          createdBy: actorId,
        },
      });
    } catch (error) {
      this.rethrowKnownConstraintError(error, data.code);
      throw error;
    }
  }

  async update(id: string, data: UpdateProgramStudiDto, actorId: string) {
    const current = await this.findOne(id);

    if (data.code && data.code !== current.code) {
      const usage = await this.getUsage(id);
      if (this.isInUse(usage)) {
        throw new ConflictException({
          code: 'PROGRAM_STUDI_CODE_LOCKED',
          message:
            'Kode Program Studi tidak dapat diubah karena masih digunakan oleh dosen atau kelas.',
          dependencies: usage,
        });
      }
      await this.ensureCodeAvailable(data.code, id);
    }

    try {
      return await prisma.programStudi.update({
        where: { id },
        data: {
          code: data.code,
          name: data.name,
          updatedBy: actorId,
        },
      });
    } catch (error) {
      this.rethrowKnownConstraintError(error, data.code);
      throw error;
    }
  }

  async remove(id: string) {
    await this.findOne(id);

    const usage = await this.getUsage(id);
    if (this.isInUse(usage)) {
      throw new ConflictException({
        code: 'PROGRAM_STUDI_IN_USE',
        message: `Program Studi tidak dapat dihapus karena masih digunakan oleh ${usage.lecturerCount} dosen dan ${usage.courseClassCount} kelas.`,
        dependencies: usage,
      });
    }

    try {
      return await prisma.programStudi.delete({
        where: { id },
      });
    } catch (error) {
      if (this.isPrismaError(error, 'P2003')) {
        throw new ConflictException({
          code: 'PROGRAM_STUDI_IN_USE',
          message:
            'Program Studi tidak dapat dihapus karena masih memiliki data terkait.',
        });
      }
      throw error;
    }
  }

  private async getUsage(id: string) {
    const [lecturerCount, courseClassCount] = await Promise.all([
      prisma.lecturer.count({ where: { prodiId: id } }),
      prisma.courseClass.count({ where: { prodiId: id } }),
    ]);

    return { lecturerCount, courseClassCount };
  }

  private isInUse(usage: { lecturerCount: number; courseClassCount: number }) {
    return usage.lecturerCount > 0 || usage.courseClassCount > 0;
  }

  private async ensureCodeAvailable(code: string, excludeId?: string) {
    const existing = await prisma.programStudi.findFirst({
      where: {
        code,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException({
        code: 'PROGRAM_STUDI_CODE_EXISTS',
        message: `Kode Program Studi ${code} sudah digunakan.`,
      });
    }
  }

  private rethrowKnownConstraintError(error: unknown, code?: string): void {
    if (this.isPrismaError(error, 'P2002')) {
      throw new ConflictException({
        code: 'PROGRAM_STUDI_CODE_EXISTS',
        message: `Kode Program Studi ${code ?? ''} sudah digunakan.`.trim(),
      });
    }
  }

  private isPrismaError(error: unknown, code: string) {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === code
    );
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
