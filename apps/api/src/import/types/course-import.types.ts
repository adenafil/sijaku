import type { ClassType, CourseJenis } from '@sijaku/database';
import type { prisma } from '@sijaku/database';

import type { ExcelRow } from './import-internal.types';

export type PrismaImportClient = typeof prisma;

export type ParsedCourseImportRow = {
  row: ExcelRow;
  rowNum: number;
  prodiName: string;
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
  code: string;
  kelas: string;
  name: string;
  prodiId: string;
  sks: number;
  jenis: CourseJenis;
  peserta: number;
  classType: ClassType;
  shouldOnTheLab: boolean;
  classNames: string[];
  lecturers: Array<{
    lecturerId: string;
    position: number;
  }>;
  rooms: Array<{
    roomId: string;
  }>;
};
