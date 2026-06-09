import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { prisma } from '@sijaku/database';
import { Prisma } from '@sijaku/database';
import { CreateLecturerDto, UpdateLecturerDto } from './dto/lecturer.dto';
import { AddLecturerUnavailabilityDto } from './dto/lecturer-preferences.dto';
import { generateExcelBuffer } from '../import/helpers/excel.helper';
import {
  createPaginatedResponse,
  calculateSkip,
} from '../common/helpers/pagination.helper';
import {
  PaginationQueryDto,
  PaginatedResponse,
} from '../common/dto/pagination.dto';
import { getOrCreateActiveAcademicVersionId } from '../settings/settings-version.helper';

const lecturerListInclude = {
  prodi: true,
  courses: {
    orderBy: {
      position: 'asc',
    },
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
  unavailabilities: true,
} satisfies Prisma.LecturerInclude;

type LecturerListItem = Prisma.LecturerGetPayload<{
  include: typeof lecturerListInclude;
}>;

const LECTURER_SLOT_TIME_RANGES = [
  { start: '07.30', end: '08.20' },
  { start: '08.20', end: '09.10' },
  { start: '09.10', end: '10.00' },
  { start: '10.00', end: '10.50' },
  { start: '10.50', end: '11.40' },
  { start: '11.40', end: '12.30' },
  { start: '12.30', end: '13.20' },
  { start: '13.20', end: '14.10' },
  { start: '14.10', end: '15.00' },
  { start: '15.00', end: '15.30' },
  { start: '15.30', end: '16.20' },
  { start: '16.20', end: '17.00' },
  { start: '17.10', end: '18.00' },
  { start: '18.00', end: '18.30' },
  { start: '18.30', end: '19.20' },
  { start: '19.20', end: '20.10' },
  { start: '20.10', end: '21.00' },
] as const;

function lecturerSlotStartToTime(slot: number): string {
  return (
    LECTURER_SLOT_TIME_RANGES[slot - 1]?.start ??
    LECTURER_SLOT_TIME_RANGES[0].start
  );
}

function lecturerSlotEndToTime(slot: number): string {
  return (
    LECTURER_SLOT_TIME_RANGES[slot - 1]?.end ??
    LECTURER_SLOT_TIME_RANGES[0].end
  );
}

@Injectable()
export class LecturersService {
  async findAll(
    query?: PaginationQueryDto,
  ): Promise<PaginatedResponse<LecturerListItem>> {
    const versionId = await getOrCreateActiveAcademicVersionId();
    const page = query?.page || 1;
    const limit = query?.limit || 25;
    const skip = calculateSkip(page, limit);

    const where: Prisma.LecturerWhereInput = { versionId };

    if (query?.search) {
      where.OR = [
        { name: { contains: query.search } },
        { code: { contains: query.search } },
      ];
    }

    const [data, total] = await Promise.all([
      prisma.lecturer.findMany({
        where,
        skip,
        take: limit,
        include: lecturerListInclude,
        orderBy: { name: 'asc' },
      }),
      prisma.lecturer.count({ where }),
    ]);

    return createPaginatedResponse(data, total, page, limit);
  }

  async findAllNoPagination() {
    const versionId = await getOrCreateActiveAcademicVersionId();

    return prisma.lecturer.findMany({
      where: { versionId },
      include: { prodi: true },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const versionId = await getOrCreateActiveAcademicVersionId();

    const lecturer = await prisma.lecturer.findFirst({
      where: { id, versionId },
      include: {
        prodi: true,
        courses: {
          orderBy: {
            position: 'asc',
          },
          include: {
            course: {
              select: {
                id: true,
                code: true,
                name: true,
                kelas: true,
                sks: true,
              },
            },
          },
        },
        unavailabilities: true,
      },
    });

    if (!lecturer) {
      throw new NotFoundException(`Lecturer with ID ${id} not found`);
    }

    return lecturer;
  }

  async findByCode(code: string) {
    const versionId = await getOrCreateActiveAcademicVersionId();

    const lecturer = await prisma.lecturer.findFirst({
      where: { versionId, code },
      include: {
        prodi: true,
        courses: {
          orderBy: {
            position: 'asc',
          },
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
        unavailabilities: true,
      },
    });

    if (!lecturer) {
      throw new NotFoundException(`Lecturer with code ${code} not found`);
    }

    return lecturer;
  }

  async create(data: CreateLecturerDto) {
    const versionId = await getOrCreateActiveAcademicVersionId();

    return prisma.lecturer.create({
      data: {
        ...data,
        versionId,
      },
      include: {
        prodi: true,
      },
    });
  }

  async update(id: string, data: UpdateLecturerDto) {
    await this.findOne(id);

    return prisma.lecturer.update({
      where: { id },
      data,
      include: {
        prodi: true,
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return prisma.lecturer.delete({ where: { id } });
  }

  async bulkDelete(ids: string[]): Promise<Prisma.BatchPayload> {
    const versionId = await getOrCreateActiveAcademicVersionId();

    return prisma.lecturer.deleteMany({
      where: { id: { in: ids }, versionId },
    });
  }

  async getCourses(id: string) {
    await this.findOne(id);

    const courseLecturers = await prisma.courseLecturer.findMany({
      where: { lecturerId: id },
      orderBy: { position: 'asc' },
      include: {
        course: {
          include: {
            courseClasses: {
              include: {
                prodi: true,
              },
            },
          },
        },
      },
    });

    return courseLecturers.map((cl) => ({
      ...cl.course,
      position: cl.position,
    }));
  }

  async getUnavailabilities(id: string) {
    await this.findOne(id);

    return prisma.lecturerUnavailability.findMany({
      where: { lecturerId: id },
      orderBy: [{ day: 'asc' }, { startSlot: 'asc' }],
    });
  }

  async addUnavailability(id: string, data: AddLecturerUnavailabilityDto) {
    await this.findOne(id);

    if (data.startSlot > data.endSlot) {
      throw new ConflictException(
        'Start slot must be less than or equal to end slot',
      );
    }

    const existing = await prisma.lecturerUnavailability.findUnique({
      where: {
        lecturerId_day_startSlot_endSlot: {
          lecturerId: id,
          day: data.day,
          startSlot: data.startSlot,
          endSlot: data.endSlot,
        },
      },
    });

    if (existing) {
      throw new ConflictException('Unavailability range already exists');
    }

    return prisma.lecturerUnavailability.create({
      data: {
        lecturerId: id,
        day: data.day,
        startSlot: data.startSlot,
        endSlot: data.endSlot,
      },
    });
  }

  async removeUnavailability(id: string, unavailabilityId: string) {
    await this.findOne(id);

    const unavailability = await prisma.lecturerUnavailability.findFirst({
      where: {
        id: unavailabilityId,
        lecturerId: id,
      },
    });

    if (!unavailability) {
      throw new NotFoundException('Unavailability not found');
    }

    return prisma.lecturerUnavailability.delete({
      where: { id: unavailabilityId },
    });
  }

  async exportToExcel(): Promise<Buffer> {
    const response = await this.findAll({ page: 1, limit: 10000 });
    const lecturers = response.data;

    const data = lecturers.map((lecturer) => ({
      code: lecturer.code,
      name: lecturer.name,
      prodi: lecturer.prodi?.name || '',
      unavailability:
        lecturer.unavailabilities
          ?.map(
            (item) =>
              `${lecturerSlotStartToTime(item.startSlot)} - ${lecturerSlotEndToTime(item.endSlot)} ${String(item.day).toLowerCase()}`,
          )
          .join(', ') || '',
      courses: lecturer.courses?.map((c) => c.course.code).join(', ') || '',
    }));

    return generateExcelBuffer(data, 'Lecturers Backup');
  }
}
