import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { prisma } from '@sijaku/database';
import { Prisma } from '@sijaku/database';
import {
  CreateCourseDto,
  UpdateCourseDto,
  AssignLecturerDto,
  ReplaceCourseLecturersDto,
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
import { getOrCreateActiveAcademicVersionId } from '../settings/settings-version.helper';

const courseListInclude = {
  prodi: true,
  lecturers: {
    orderBy: {
      position: 'asc',
    },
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
} satisfies Prisma.CourseInclude;

type CourseListItem = Prisma.CourseGetPayload<{
  include: typeof courseListInclude;
}>;

@Injectable()
export class CoursesService {
  private async getCourseOrThrow(id: string, versionId: string) {
    const course = await prisma.course.findFirst({
      where: { id, versionId },
      include: {
        prodi: true,
        lecturers: {
          orderBy: {
            position: 'asc',
          },
          include: {
            lecturer: true,
          },
        },
        rooms: {
          include: {
            room: true,
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${id} not found`);
    }

    return course;
  }

  async findAll(
    query?: GetCoursesQueryDto,
  ): Promise<PaginatedResponse<CourseListItem>> {
    const versionId = await getOrCreateActiveAcademicVersionId();
    const page = query?.page || 1;
    const limit = query?.limit || 25;
    const skip = calculateSkip(page, limit);

    const where: Prisma.CourseWhereInput = { versionId };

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
        include: courseListInclude,
        orderBy: [{ prodi: { name: 'asc' } }, { code: 'asc' }, { kelas: 'asc' }],
      }),
      prisma.course.count({ where }),
    ]);

    return createPaginatedResponse(data, total, page, limit);
  }

  async findOne(id: string) {
    const versionId = await getOrCreateActiveAcademicVersionId();

    return this.getCourseOrThrow(id, versionId);
  }

  async findByCode(code: string, kelas?: string) {
    const versionId = await getOrCreateActiveAcademicVersionId();
    const where: { versionId: string; code: string; kelas?: string } = {
      versionId,
      code,
    };
    if (kelas) {
      where.kelas = kelas;
    }

    const courses = await prisma.course.findMany({
      where,
      include: {
        prodi: true,
        lecturers: {
          orderBy: {
            position: 'asc',
          },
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
    const versionId = await getOrCreateActiveAcademicVersionId();
    const existing = await prisma.course.findFirst({
      where: {
        versionId,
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
        versionId,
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

  async bulkDelete(ids: string[]): Promise<Prisma.BatchPayload> {
    const versionId = await getOrCreateActiveAcademicVersionId();

    return prisma.course.deleteMany({
      where: { id: { in: ids }, versionId },
    });
  }

  async assignLecturer(courseId: string, data: AssignLecturerDto) {
    const versionId = await getOrCreateActiveAcademicVersionId();
    await this.getCourseOrThrow(courseId, versionId);

    const lecturer = await prisma.lecturer.findFirst({
      where: { id: data.lecturerId, versionId },
    });

    if (!lecturer) {
      throw new NotFoundException(`Lecturer with ID ${data.lecturerId} not found`);
    }

    const existing = await prisma.courseLecturer.findFirst({
      where: {
        courseId,
        lecturerId: data.lecturerId,
      },
    });

    if (existing) {
      throw new ConflictException('This lecturer is already assigned to this course');
    }

    const lastAssignment = await prisma.courseLecturer.findFirst({
      where: { courseId },
      orderBy: { position: 'desc' },
    });

    return prisma.courseLecturer.create({
      data: {
        courseId,
        lecturerId: data.lecturerId,
        position: (lastAssignment?.position ?? 0) + 1,
      },
      include: {
        lecturer: true,
      },
    });
  }

  async replaceLecturers(courseId: string, data: ReplaceCourseLecturersDto) {
    const versionId = await getOrCreateActiveAcademicVersionId();
    await this.getCourseOrThrow(courseId, versionId);

    const lecturerIds = data.lecturerIds.map((lecturerId) => lecturerId.trim());

    if (lecturerIds.some((lecturerId) => lecturerId.length === 0)) {
      throw new BadRequestException('Lecturer IDs must not be empty');
    }

    const uniqueLecturerIds = new Set(lecturerIds);
    if (uniqueLecturerIds.size !== lecturerIds.length) {
      throw new BadRequestException('Duplicate lecturer IDs are not allowed');
    }

    const lecturers = await prisma.lecturer.findMany({
      where: {
        versionId,
        id: { in: lecturerIds },
      },
      select: { id: true },
    });

    if (lecturers.length !== lecturerIds.length) {
      const foundIds = new Set(lecturers.map((lecturer) => lecturer.id));
      const missingLecturerId = lecturerIds.find(
        (lecturerId) => !foundIds.has(lecturerId),
      );

      throw new NotFoundException(
        `Lecturer with ID ${missingLecturerId ?? 'unknown'} not found`,
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.courseLecturer.deleteMany({
        where: { courseId },
      });

      await tx.courseLecturer.createMany({
        data: lecturerIds.map((lecturerId, index) => ({
          courseId,
          lecturerId,
          position: index + 1,
        })),
      });
    });

    return this.getCourseOrThrow(courseId, versionId);
  }

  async removeLecturer(courseId: string, lecturerId: string) {
    const versionId = await getOrCreateActiveAcademicVersionId();
    await this.getCourseOrThrow(courseId, versionId);

    const assignment = await prisma.courseLecturer.findFirst({
      where: {
        courseId,
        lecturerId,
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
