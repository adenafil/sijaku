import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { prisma } from '@sijaku/database';
import { Prisma } from '@prisma/client';
import {
  CreateCourseDto,
  UpdateCourseDto,
  AssignLecturerDto,
  AssignRoomDto,
  GetCoursesQueryDto,
} from './dto/course.dto';
import { generateExcelBuffer } from '../import/helpers/excel.helper';
import {
  COURSE_IMPORT_EXPORT_HEADERS,
  createCourseImportExportRow,
  type CourseImportExportRow,
} from '../import/helpers/course-import-export.helper';
import { createPaginatedResponse, calculateSkip } from '../common/helpers/pagination.helper';
import { PaginatedResponse } from '../common/dto/pagination.dto';
import type { BulkDeleteResultDto } from '../common/dto/bulk-delete.dto';
import { runBulkDelete } from '../common/helpers/bulk-delete.helper';

@Injectable()
export class CoursesService {
  async findAll(query?: GetCoursesQueryDto): Promise<PaginatedResponse<any>> {
    const page = query?.page || 1;
    const limit = query?.limit || 25;
    const skip = calculateSkip(page, limit);

    const where: Prisma.CourseWhereInput = {};

    if (query?.search) {
      where.OR = [
        { name: { contains: query.search } },
        { code: { contains: query.search } },
        { kelas: { contains: query.search } },
      ];
    }

    if (query?.prodiId) where.prodiId = query.prodiId;
    if (query?.jenis) where.jenis = query.jenis;
    if (query?.classType) where.classType = query.classType;

    const [data, total] = await Promise.all([
      prisma.course.findMany({
        where,
        skip,
        take: limit,
        include: {
          prodi: true,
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
                  capacity: true,
                },
              },
            },
          },
        },
        orderBy: [{ prodi: { name: 'asc' } }, { code: 'asc' }, { kelas: 'asc' }],
      }),
      prisma.course.count({ where }),
    ]);

    return createPaginatedResponse(data, total, page, limit);
  }

  async findOne(id: string) {
    const course = await prisma.course.findUnique({
      where: { id },
      include: {
        prodi: true,
        lecturers: {
          include: {
            lecturer: true,
          },
        },
        rooms: {
          include: {
            room: true,
          },
          orderBy: {
            priority: 'asc',
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${id} not found`);
    }

    return course;
  }

  async findByCode(code: string, kelas?: string) {
    const where: { code: string; kelas?: string } = { code };
    if (kelas) {
      where.kelas = kelas;
    }

    const courses = await prisma.course.findMany({
      where,
      include: {
        prodi: true,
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
      },
    });

    if (courses.length === 0) {
      throw new NotFoundException(
        `Course with code ${code}${kelas ? ` and class ${kelas}` : ''} not found`,
      );
    }

    return kelas ? courses[0] : courses;
  }

  async create(data: CreateCourseDto) {
    const existing = await prisma.course.findFirst({
      where: {
        code: data.code,
        kelas: data.kelas,
        prodiId: data.prodiId,
      },
    });

    if (existing) {
      throw new ConflictException(
        `Course with code ${data.code}, class ${data.kelas}, and prodi already exists`,
      );
    }

    return prisma.course.create({
      data: {
        ...data,
        jenis: data.jenis ?? 'WAJIB',
        classType: data.classType ?? 'PAGI',
        shouldOnTheLab: data.shouldOnTheLab ?? false,
      },
      include: {
        prodi: true,
      },
    });
  }

  async update(id: string, data: UpdateCourseDto) {
    await this.findOne(id);

    return prisma.course.update({
      where: { id },
      data,
      include: {
        prodi: true,
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return prisma.course.delete({ where: { id } });
  }

  async bulkDelete(ids: string[]): Promise<BulkDeleteResultDto> {
    return runBulkDelete(ids, (id) => this.remove(id));
  }

  async assignLecturer(courseId: string, data: AssignLecturerDto) {
    await this.findOne(courseId);

    const lecturerTypeTyped = data.lecturerType as
      | 'PRIMARY_1'
      | 'PRIMARY_2'
      | 'EXTERNAL_1'
      | 'EXTERNAL_2';

    const existing = await prisma.courseLecturer.findFirst({
      where: {
        courseId,
        lecturerId: data.lecturerId,
        lecturerType: lecturerTypeTyped,
      },
    });

    if (existing) {
      throw new ConflictException(
        'This lecturer is already assigned to this course with the same type',
      );
    }

    return prisma.courseLecturer.create({
      data: {
        courseId,
        lecturerId: data.lecturerId,
        lecturerType: lecturerTypeTyped,
      },
      include: {
        lecturer: true,
      },
    });
  }

  async removeLecturer(
    courseId: string,
    lecturerId: string,
    lecturerType: string,
  ) {
    await this.findOne(courseId);

    const assignment = await prisma.courseLecturer.findFirst({
      where: {
        courseId,
        lecturerId,
        lecturerType: lecturerType as
          | 'PRIMARY_1'
          | 'PRIMARY_2'
          | 'EXTERNAL_1'
          | 'EXTERNAL_2',
      },
    });

    if (!assignment) {
      throw new NotFoundException('Lecturer assignment not found');
    }

    return prisma.courseLecturer.delete({
      where: { id: assignment.id },
    });
  }

  async assignRoom(courseId: string, data: AssignRoomDto) {
    await this.findOne(courseId);

    const existing = await prisma.courseRoom.findFirst({
      where: {
        courseId,
        roomId: data.roomId,
      },
    });

    if (existing) {
      throw new ConflictException(
        'This room is already assigned to this course',
      );
    }

    return prisma.courseRoom.create({
      data: {
        courseId,
        roomId: data.roomId,
        priority: data.priority ?? 1,
      },
      include: {
        room: true,
      },
    });
  }

  async removeRoom(courseId: string, roomId: string) {
    await this.findOne(courseId);

    const assignment = await prisma.courseRoom.findFirst({
      where: {
        courseId,
        roomId,
      },
    });

    if (!assignment) {
      throw new NotFoundException('Room assignment not found');
    }

    return prisma.courseRoom.delete({
      where: { id: assignment.id },
    });
  }

  async getSchedules(id: string) {
    await this.findOne(id);

    return prisma.scheduleEntry.findMany({
      where: { courseId: id },
      include: {
        lecturer: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
        room: {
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
    const courses = response.data;

    const data: CourseImportExportRow[] = courses.map((course) =>
      createCourseImportExportRow(course),
    );

    return generateExcelBuffer(
      data,
      'Courses Backup',
      [...COURSE_IMPORT_EXPORT_HEADERS],
    );
  }
}
