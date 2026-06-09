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

const courseListInclude: any = {
  courseClasses: {
    include: {
      prodi: true,
    },
    orderBy: {
      sortOrder: 'asc',
    },
  },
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
};

type CourseListItem = any;

type CourseClassInput = {
  prodiId: string;
  className: string;
};

function normalizeClassName(className: string) {
  return className
    .trim()
    .replace(/\s*-\s*/g, '-')
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

function buildAudienceSignature(classes: CourseClassInput[]) {
  return classes
    .map((item) => normalizeClassName(item.className).toLowerCase().replace(/\s+/g, ''))
    .sort((left, right) => left.localeCompare(right))
    .join('::');
}

function buildKelasLabel(classes: CourseClassInput[]) {
  return classes.map((item) => normalizeClassName(item.className)).join(', ');
}

function normalizeCourseClasses(classes: CourseClassInput[]) {
  if (classes.length === 0) {
    throw new BadRequestException('At least one class audience is required');
  }

  const normalized = classes.map((item) => ({
    prodiId: item.prodiId.trim(),
    className: normalizeClassName(item.className),
  }));

  if (normalized.some((item) => item.prodiId.length === 0 || item.className.length === 0)) {
    throw new BadRequestException('Class audience rows must include both Program Studi and class name');
  }

  const uniqueKeys = new Set(normalized.map((item) => `${item.prodiId}::${item.className}`));
  if (uniqueKeys.size !== normalized.length) {
    throw new BadRequestException('Duplicate class audience rows are not allowed');
  }

  return normalized;
}

function buildProgramStudis(course: CourseListItem) {
  const seen = new Set<string>();

  return course.courseClasses.flatMap((courseClass) => {
    if (!courseClass.prodi || seen.has(courseClass.prodi.id)) {
      return [];
    }

    seen.add(courseClass.prodi.id);
    return [{
      id: courseClass.prodi.id,
      name: courseClass.prodi.name,
      code: courseClass.prodi.code,
    }];
  });
}

function serializeCourse(course: CourseListItem) {
  return {
    ...course,
    classes: course.courseClasses.map((courseClass) => ({
      id: courseClass.id,
      prodiId: courseClass.prodiId,
      className: courseClass.className,
      sortOrder: courseClass.sortOrder,
      prodi: courseClass.prodi,
    })),
    programStudis: buildProgramStudis(course),
  };
}

@Injectable()
export class CoursesService {
  private async getCourseOrThrow(id: string, versionId: string) {
    const course = await prisma.course.findFirst({
      where: { id, versionId },
      include: courseListInclude,
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${id} not found`);
    }

    return course;
  }

  private async assertClassesExist(versionId: string, classes: CourseClassInput[]) {
    const prodiIds = Array.from(new Set(classes.map((item) => item.prodiId)));
    const programStudis = await prisma.programStudi.findMany({
      where: {
        versionId,
        id: { in: prodiIds },
      },
      select: { id: true, code: true },
    });

    if (programStudis.length !== prodiIds.length) {
      const foundIds = new Set(programStudis.map((item) => item.id));
      const missingId = prodiIds.find((prodiId) => !foundIds.has(prodiId));
      throw new NotFoundException(`Program Studi with ID ${missingId ?? 'unknown'} not found`);
    }

    const codeById = new Map(programStudis.map((item) => [item.id, item.code] as const));

    for (const item of classes) {
      const expectedCode = codeById.get(item.prodiId);
      const classPrefix = item.className.match(/^([A-Z]+)/)?.[1];

      if (expectedCode && classPrefix && expectedCode !== classPrefix) {
        throw new BadRequestException(
          `Class ${item.className} does not match Program Studi code ${expectedCode}`,
        );
      }
    }
  }

  async findAll(
    query?: GetCoursesQueryDto,
  ): Promise<PaginatedResponse<ReturnType<typeof serializeCourse>>> {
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

    if (query?.prodiId) {
      (where as any).courseClasses = {
        some: {
          prodiId: query.prodiId,
        },
      };
    }

    if (query?.jenis) where.jenis = query.jenis;
    if (query?.classType) where.classType = query.classType;

    const [data, total] = await Promise.all([
      prisma.course.findMany({
        where,
        skip,
        take: limit,
        include: courseListInclude,
        orderBy: [{ code: 'asc' }, { kelas: 'asc' }],
      }),
      prisma.course.count({ where }),
    ]);

    return createPaginatedResponse(data.map(serializeCourse), total, page, limit);
  }

  async findOne(id: string) {
    const versionId = await getOrCreateActiveAcademicVersionId();
    return serializeCourse(await this.getCourseOrThrow(id, versionId));
  }

  async findByCode(code: string, kelas?: string) {
    const versionId = await getOrCreateActiveAcademicVersionId();
    const normalizedKelas = kelas ? normalizeClassName(kelas) : undefined;

    const courses = await prisma.course.findMany({
      where: {
        versionId,
        code,
        ...(normalizedKelas
          ? {
              courseClasses: {
                some: {
                  className: normalizedKelas,
                },
              },
            }
          : {}),
      },
      include: courseListInclude,
    });

    if (courses.length === 0) {
      throw new NotFoundException(
        `Course with code ${code}${kelas ? ` and class ${kelas}` : ''} not found`,
      );
    }

    const serialized = courses.map(serializeCourse);
    return kelas ? serialized[0] : serialized;
  }

  async create(data: CreateCourseDto) {
    const versionId = await getOrCreateActiveAcademicVersionId();
    const classes = normalizeCourseClasses(data.classes);

    await this.assertClassesExist(versionId, classes);

    const audienceSignature = buildAudienceSignature(classes);
    const kelas = buildKelasLabel(classes);

    const existing = await prisma.course.findFirst({
      where: {
        versionId,
        code: data.code,
        audienceSignature,
      },
    });

    if (existing) {
      throw new ConflictException(`Course with code ${data.code} and the same class audience already exists`);
    }

    const created = await prisma.course.create({
      data: {
        versionId,
        audienceSignature,
        kelas,
        code: data.code,
        name: data.name,
        sks: data.sks,
        jenis: data.jenis ?? 'WAJIB',
        peserta: data.peserta,
        classType: data.classType ?? 'PAGI',
        shouldOnTheLab: data.shouldOnTheLab ?? false,
        courseClasses: {
          create: classes.map((item, index) => ({
            prodiId: item.prodiId,
            className: item.className,
            sortOrder: index + 1,
          })),
        },
      } as any,
      include: courseListInclude,
    });

    return serializeCourse(created);
  }

  async update(id: string, data: UpdateCourseDto) {
    const versionId = await getOrCreateActiveAcademicVersionId();
    const currentCourse = await this.getCourseOrThrow(id, versionId);

    const updateData: any = {
      code: data.code,
      name: data.name,
      sks: data.sks,
      jenis: data.jenis,
      peserta: data.peserta,
      classType: data.classType,
      shouldOnTheLab: data.shouldOnTheLab,
    };

    if (data.classes) {
      const classes = normalizeCourseClasses(data.classes);
      await this.assertClassesExist(versionId, classes);

      const audienceSignature = buildAudienceSignature(classes);
      const kelas = buildKelasLabel(classes);
      const targetCode = data.code ?? currentCourse.code;

      const conflictingCourse = await prisma.course.findFirst({
        where: {
          versionId,
          code: targetCode,
          audienceSignature,
          id: { not: id },
        },
      });

      if (conflictingCourse) {
        throw new ConflictException(`Course with code ${targetCode} and the same class audience already exists`);
      }

      updateData.audienceSignature = audienceSignature;
      updateData.kelas = kelas;
      updateData.courseClasses = {
        deleteMany: {},
        create: classes.map((item, index) => ({
          prodiId: item.prodiId,
          className: item.className,
          sortOrder: index + 1,
        })),
      };
    }

    const updated = await prisma.course.update({
      where: { id },
      data: updateData,
      include: courseListInclude,
    });

    return serializeCourse(updated);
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
      const missingLecturerId = lecturerIds.find((lecturerId) => !foundIds.has(lecturerId));
      throw new NotFoundException(`Lecturer with ID ${missingLecturerId ?? 'unknown'} not found`);
    }

    await prisma.$transaction(async (tx) => {
      await tx.courseLecturer.deleteMany({ where: { courseId } });
      await tx.courseLecturer.createMany({
        data: lecturerIds.map((lecturerId, index) => ({
          courseId,
          lecturerId,
          position: index + 1,
        })),
      });
    });

    return this.findOne(courseId);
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
      throw new ConflictException('This room is already assigned to this course');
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
