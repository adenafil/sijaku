import { Injectable } from '@nestjs/common';
import { ClassType, Prisma, RoomType } from '@sijaku/database';
import { prisma } from '@sijaku/database';
import { ExportQueryDto, ImportStats } from './dto/import.dto';
import { generateExcelBuffer, parseExcelFile } from './helpers/excel.helper';
import {
  COURSE_IMPORT_EXPORT_HEADERS,
  createCourseImportExportRow,
  getCoursesTemplateRows,
  type CourseImportExportRow,
} from './helpers/course-import-export.helper';
import {
  createRoomImportExportRow,
  getRoomsTemplateRows,
  ROOM_IMPORT_EXPORT_HEADERS,
} from './helpers/room-import-export.helper';
import {
  createLecturerImportExportRow,
  getLecturersTemplateRows,
  LECTURER_IMPORT_EXPORT_HEADERS,
} from './helpers/lecturer-import-export.helper';
import { processCourseImport } from './helpers/course-import.processor';
import { processLecturerImport } from './helpers/lecturer-import.processor';
import { processRoomImport } from './helpers/room-import.processor';
import { getOrCreateActiveAcademicVersionId } from '../settings/settings-version.helper';

@Injectable()
export class ImportService {
  async importCourses(
    buffer: Buffer,
    overwrite: boolean = false,
  ): Promise<ImportStats> {
    const versionId = await getOrCreateActiveAcademicVersionId();
    return processCourseImport(parseExcelFile(buffer), overwrite, prisma, versionId);
  }

  async importLecturers(
    buffer: Buffer,
    overwrite: boolean = false,
  ): Promise<ImportStats> {
    const versionId = await getOrCreateActiveAcademicVersionId();
    return processLecturerImport(parseExcelFile(buffer), overwrite, prisma, versionId);
  }

  async importRooms(
    buffer: Buffer,
    overwrite: boolean = false,
  ): Promise<ImportStats> {
    const versionId = await getOrCreateActiveAcademicVersionId();
    return processRoomImport(parseExcelFile(buffer), overwrite, prisma, versionId);
  }

  async exportCourses(query: ExportQueryDto): Promise<Buffer> {
    const versionId = await getOrCreateActiveAcademicVersionId();
    const where: Prisma.CourseWhereInput = { versionId };

    if (query.prodiId) {
      (where as any).courseClasses = {
        some: {
          prodiId: query.prodiId,
        },
      };
    }

    if (query.classType) {
      where.classType = query.classType as ClassType;
    }

    const courses = await prisma.course.findMany({
      where,
      include: {
        courseClasses: {
          include: {
            prodi: true,
          },
          orderBy: {
            sortOrder: 'asc',
          },
        },
        lecturers: {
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

    const data: CourseImportExportRow[] = courses.map((course) =>
      createCourseImportExportRow(course),
    );

    return generateExcelBuffer(data, 'Courses', [...COURSE_IMPORT_EXPORT_HEADERS]);
  }

  async exportLecturers(query: ExportQueryDto): Promise<Buffer> {
    const versionId = await getOrCreateActiveAcademicVersionId();
    const where: Prisma.LecturerWhereInput = { versionId };

    if (query.prodiId) {
      where.prodiId = query.prodiId;
    }

    const lecturers = await prisma.lecturer.findMany({
      where,
      include: {
        prodi: true,
        unavailabilities: true,
      },
    });

    const data = lecturers.map((lecturer) =>
      createLecturerImportExportRow(lecturer),
    );

    return generateExcelBuffer(
      data,
      'Lecturers',
      [...LECTURER_IMPORT_EXPORT_HEADERS],
    );
  }

  async exportRooms(query: ExportQueryDto): Promise<Buffer> {
    const versionId = await getOrCreateActiveAcademicVersionId();
    const where: Prisma.RoomWhereInput = { versionId };

    if (query.roomType) {
      where.type = query.roomType as RoomType;
    }

    const rooms = await prisma.room.findMany({
      where,
    });

    const data = rooms.map((room) => createRoomImportExportRow(room));

    return generateExcelBuffer(data, 'Rooms', [...ROOM_IMPORT_EXPORT_HEADERS]);
  }

  getCoursesTemplate(): Buffer {
    const data: CourseImportExportRow[] = getCoursesTemplateRows();

    return generateExcelBuffer(
      data,
      'Courses Template',
      [...COURSE_IMPORT_EXPORT_HEADERS],
    );
  }

  getLecturersTemplate(): Buffer {
    const data = getLecturersTemplateRows();

    return generateExcelBuffer(
      data,
      'Lecturers Template',
      [...LECTURER_IMPORT_EXPORT_HEADERS],
    );
  }

  getRoomsTemplate(): Buffer {
    const data = getRoomsTemplateRows();

    return generateExcelBuffer(
      data,
      'Rooms Template',
      [...ROOM_IMPORT_EXPORT_HEADERS],
    );
  }
}
