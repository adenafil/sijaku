import type { ClassType, CourseJenis } from '@sijaku/database';
import type { prisma } from '@sijaku/database';

import type { ExcelRow } from './import-internal.types';

export type PrismaImportClient = typeof prisma;

export type ParsedCourseImportRow = {
  row: ExcelRow;
  rowNum: number;
  prodiNames: string[];
  kelas: string;
  code: string;
  name: string;
  sks: number;
  jenis: CourseJenis;
  peserta: number;
  classType: ClassType;
  shouldOnTheLab: boolean;
  classNames: string[];
  lecturerCodes: string[];
  roomCodes: string[];
};

export type PreparedCourseRow = {
  row: ExcelRow;
  rowNum: number;
  key: string;
  audienceSignature: string;
  code: string;
  kelas: string;
  name: string;
  sks: number;
  jenis: CourseJenis;
  peserta: number;
  classType: ClassType;
  shouldOnTheLab: boolean;
  classes: Array<{
    className: string;
    prodiId: string;
    sortOrder: number;
  }>;
  lecturers: Array<{
    lecturerId: string;
    position: number;
  }>;
  rooms: Array<{
    roomId: string;
  }>;
};
