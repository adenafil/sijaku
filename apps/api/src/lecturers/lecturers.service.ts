import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { prisma } from '@sijaku/database';
import { DayOfWeek, PreferenceLevel, Prisma } from '@sijaku/database';
import { CreateLecturerDto, UpdateLecturerDto } from './dto/lecturer.dto';
import {
  AddResearchDayDto,
  AddPreferredTimeDto,
} from './dto/lecturer-preferences.dto';
import { generateExcelBuffer } from '../import/helpers/excel.helper';
import { createPaginatedResponse, calculateSkip } from '../common/helpers/pagination.helper';
import { PaginationQueryDto, PaginatedResponse } from '../common/dto/pagination.dto';
import type { BulkDeleteResultDto } from '../common/dto/bulk-delete.dto';
import { runBulkDelete } from '../common/helpers/bulk-delete.helper';

const lecturerListInclude = {
  prodi: true,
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
  researchDays: true,
  preferredTimes: true,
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
  return LECTURER_SLOT_TIME_RANGES[slot - 1]?.start ?? LECTURER_SLOT_TIME_RANGES[0].start;
}

function lecturerSlotEndToTime(slot: number): string {
  return LECTURER_SLOT_TIME_RANGES[slot - 1]?.end ?? LECTURER_SLOT_TIME_RANGES[0].end;
}

@Injectable()
export class LecturersService {
  async findAll(
    query?: PaginationQueryDto,
  ): Promise<PaginatedResponse<LecturerListItem>> {
    const page = query?.page || 1;
    const limit = query?.limit || 25;
    const skip = calculateSkip(page, limit);

    const where: Prisma.LecturerWhereInput = {};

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

  // Get all lecturers without pagination (for dropdowns)
  async findAllNoPagination() {
    return prisma.lecturer.findMany({
      include: {
        prodi: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const lecturer = await prisma.lecturer.findUnique({
      where: { id },
      include: {
        prodi: true,
        courses: {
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
        researchDays: true,
        preferredTimes: true,
      },
    });

    if (!lecturer) {
      throw new NotFoundException(`Lecturer with ID ${id} not found`);
    }

    return lecturer;
  }

  async findByCode(code: string) {
    const lecturer = await prisma.lecturer.findUnique({
      where: { code },
      include: {
        prodi: true,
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
    });

    if (!lecturer) {
      throw new NotFoundException(`Lecturer with code ${code} not found`);
    }

    return lecturer;
  }

  async create(data: CreateLecturerDto) {
    return prisma.lecturer.create({
      data: {
        ...data,
        transitTime: data.transitTime ?? 0,
        maxDailyPeriods: data.maxDailyPeriods ?? 8,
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

  async bulkDelete(ids: string[]): Promise<BulkDeleteResultDto> {
    return runBulkDelete(ids, (id) => this.remove(id));
  }

  async getCourses(id: string) {
    await this.findOne(id);

    const courseLecturers = await prisma.courseLecturer.findMany({
      where: { lecturerId: id },
      include: {
        course: {
          include: {
            prodi: true,
          },
        },
      },
    });

    return courseLecturers.map((cl) => ({
      ...cl.course,
      lecturerType: cl.lecturerType,
    }));
  }

  // ====================
  // Research Days Management
  // ====================

  async getResearchDays(id: string) {
    await this.findOne(id);

    return prisma.lecturerResearchDay.findMany({
      where: { lecturerId: id },
      orderBy: { day: 'asc' },
    });
  }

  async addResearchDay(id: string, data: AddResearchDayDto) {
    await this.findOne(id);

    // Check if research day already exists
    const existing = await prisma.lecturerResearchDay.findUnique({
      where: {
        lecturerId_day: {
          lecturerId: id,
          day: data.day,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Research day ${data.day} already exists for this lecturer`,
      );
    }

    return prisma.lecturerResearchDay.create({
      data: {
        lecturerId: id,
        day: data.day,
      },
    });
  }

  async removeResearchDay(id: string, day: DayOfWeek) {
    await this.findOne(id);

    const researchDay = await prisma.lecturerResearchDay.findUnique({
      where: {
        lecturerId_day: {
          lecturerId: id,
          day,
        },
      },
    });

    if (!researchDay) {
      throw new NotFoundException(
        `Research day ${day} not found for this lecturer`,
      );
    }

    return prisma.lecturerResearchDay.delete({
      where: { id: researchDay.id },
    });
  }

  // ====================
  // Preferred Times Management
  // ====================

  async getPreferredTimes(id: string) {
    await this.findOne(id);

    return prisma.lecturerPreferredTime.findMany({
      where: { lecturerId: id },
      orderBy: [{ day: 'asc' }, { startSlot: 'asc' }],
    });
  }

  async addPreferredTime(id: string, data: AddPreferredTimeDto) {
    await this.findOne(id);

    // Validate startSlot <= endSlot. Equal values represent a single-slot range.
    if (data.startSlot > data.endSlot) {
      throw new ConflictException('Start slot must be less than or equal to end slot');
    }

    return prisma.lecturerPreferredTime.create({
      data: {
        lecturerId: id,
        day: data.day,
        startSlot: data.startSlot,
        endSlot: data.endSlot,
        preferenceLevel: data.preferenceLevel ?? PreferenceLevel.HIGH,
      },
    });
  }

  async removePreferredTime(id: string, preferredTimeId: string) {
    await this.findOne(id);

    const preferredTime = await prisma.lecturerPreferredTime.findFirst({
      where: {
        id: preferredTimeId,
        lecturerId: id,
      },
    });

    if (!preferredTime) {
      throw new NotFoundException('Preferred time not found');
    }

    return prisma.lecturerPreferredTime.delete({
      where: { id: preferredTimeId },
    });
  }

  async exportToExcel(): Promise<Buffer> {
    const response = await this.findAll({ page: 1, limit: 10000 });
    const lecturers = response.data;

    const data = lecturers.map((lecturer) => ({
      code: lecturer.code,
      name: lecturer.name,
      prodi: lecturer.prodi?.name || '',
      transitTime: lecturer.transitTime,
      maxDailyPeriods: lecturer.maxDailyPeriods,
      preferredRoom: lecturer.preferredRoom || '',
      researchDays: lecturer.researchDays?.map((d) => d.day).join(', ') || '',
      preferredTimes:
        lecturer.preferredTimes
          ?.map(
            (t) =>
              `${lecturerSlotStartToTime(t.startSlot)} - ${lecturerSlotEndToTime(t.endSlot)} ${t.day}`,
          )
          .join(', ') || '',
      courses: lecturer.courses?.map((c) => c.course.code).join(', ') || '',
    }));

    return generateExcelBuffer(data, 'Lecturers Backup');
  }
}
