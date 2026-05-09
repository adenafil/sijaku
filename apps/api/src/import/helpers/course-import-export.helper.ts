/**
 * Defines the official column order for course import/export spreadsheets.
 *
 * The import and course export services use this header list when generating
 * Excel templates and export files, so the resulting sheet matches the course
 * import contract expected by the parser, including lecturer assignment,
 * class type, lab flag, and room columns.
 *
 * @returns A readonly list of course spreadsheet headers in export order.
 *
 * @example
 * ```ts
 * const headers = [...COURSE_IMPORT_EXPORT_HEADERS];
 *
 * // Passed to the Excel export builder for the matakuliah template/export sheet.
 * console.log(headers);
 * // [
 * //   'Prodi',
 * //   'Kelas',
 * //   'Kode_Matakuliah',
 * //   'Mata_Kuliah',
 * //   'SKS',
 * //   'Jenis',
 * //   'Peserta',
 * //   'Kode_Dosen1',
 * //   'Kode_Dosen2',
 * //   'Kode_Dosen_Prodi_Lain1',
 * //   'Kode_Dosen_Prodi_Lain2',
 * //   'Class_Type',
 * //   'should_on_the_lab',
 * //   'rooms',
 * // ]
 * ```
 */
export const COURSE_IMPORT_EXPORT_HEADERS = [
  'Prodi',
  'Kelas',
  'Kode_Matakuliah',
  'Mata_Kuliah',
  'SKS',
  'Jenis',
  'Peserta',
  'Kode_Dosen1',
  'Kode_Dosen2',
  'Kode_Dosen_Prodi_Lain1',
  'Kode_Dosen_Prodi_Lain2',
  'Class_Type',
  'should_on_the_lab',
  'rooms',
] as const;

export type CourseImportExportHeader =
  (typeof COURSE_IMPORT_EXPORT_HEADERS)[number];

export type CourseImportExportRow = {
  Prodi: string;
  Kelas: string;
  Kode_Matakuliah: string;
  Mata_Kuliah: string;
  SKS: number;
  Jenis: 'wajib' | 'pilihan';
  Peserta: number;
  Kode_Dosen1: string;
  Kode_Dosen2: string;
  Kode_Dosen_Prodi_Lain1: string;
  Kode_Dosen_Prodi_Lain2: string;
  Class_Type: 'pagi' | 'sore';
  should_on_the_lab: 'yes' | 'no';
  rooms: string;
};

type CourseImportExportLecturer = {
  lecturerType: 'PRIMARY_1' | 'PRIMARY_2' | 'EXTERNAL_1' | 'EXTERNAL_2';
  lecturer: {
    code: string;
  };
};

type CourseImportExportRoom = {
  room: {
    code: string;
  };
};

type CourseImportExportSource = {
  prodi: {
    name: string;
  } | null;
  kelas: string;
  code: string;
  name: string;
  sks: number;
  jenis: string;
  peserta: number;
  classType: string;
  shouldOnTheLab: boolean;
  lecturers?: CourseImportExportLecturer[];
  rooms?: CourseImportExportRoom[];
};

/**
 * Resolves a lecturer code for one course export column based on lecturer role.
 *
 * Course export rows store lecturer assignments in separate columns such as
 * `Kode_Dosen1`, `Kode_Dosen2`, and `Kode_Dosen_Prodi_Lain1`. This helper
 * finds the first lecturer matching the requested `lecturerType` and returns
 * its code, or an empty string when that role is not assigned for the course.
 *
 * @param lecturers - Lecturer assignments attached to the course export source.
 * @param lecturerType - Lecturer role to resolve for the target export column.
 * @returns The lecturer code for the requested role, or an empty string.
 *
 * @example
 * ```ts
 * const lecturers = [
 *   { lecturerType: 'PRIMARY_1', lecturer: { code: 'NGT' } },
 *   { lecturerType: 'EXTERNAL_1', lecturer: { code: 'EXT01' } },
 * ];
 *
 * getLecturerCode(lecturers, 'PRIMARY_1'); // 'NGT'
 * getLecturerCode(lecturers, 'PRIMARY_2'); // ''
 * getLecturerCode(lecturers, 'EXTERNAL_1'); // 'EXT01'
 * ```
 */
function getLecturerCode(
  lecturers: CourseImportExportLecturer[] | undefined,
  lecturerType: CourseImportExportLecturer['lecturerType'],
): string {
  return lecturers?.find((item) => item.lecturerType === lecturerType)?.lecturer
    .code ?? '';
}

/**
 * Creates one course spreadsheet row in the official import/export contract
 * shape.
 *
 * The helper maps course domain data into the fixed column structure defined
 * by `COURSE_IMPORT_EXPORT_HEADERS`, resolving lecturer assignments into the
 * `Kode_Dosen*` columns, normalizing class type and course type labels, and
 * serializing room assignments into the comma-separated `rooms` column used by
 * course import/export files.
 *
 * @param source - Course data source from the database/export layer.
 * @returns A row object ready to be written into the course import/export
 * sheet.
 *
 * @example
 * ```ts
 * const row = createCourseImportExportRow({
 *   prodi: { name: 'Informatika' },
 *   kelas: 'IF-3A',
 *   code: 'IF13KA14',
 *   name: 'Kalkulus',
 *   sks: 3,
 *   jenis: 'WAJIB',
 *   peserta: 35,
 *   classType: 'PAGI',
 *   shouldOnTheLab: false,
 *   lecturers: [
 *     { lecturerType: 'PRIMARY_1', lecturer: { code: 'NGT' } },
 *     { lecturerType: 'EXTERNAL_1', lecturer: { code: 'EXT01' } },
 *   ],
 *   rooms: [{ room: { code: 'CM-101' } }],
 * });
 *
 * console.log(row);
 * // {
 * //   Prodi: 'Informatika',
 * //   Kelas: 'IF-3A',
 * //   Kode_Matakuliah: 'IF13KA14',
 * //   Mata_Kuliah: 'Kalkulus',
 * //   SKS: 3,
 * //   Jenis: 'wajib',
 * //   Peserta: 35,
 * //   Kode_Dosen1: 'NGT',
 * //   Kode_Dosen2: '',
 * //   Kode_Dosen_Prodi_Lain1: 'EXT01',
 * //   Kode_Dosen_Prodi_Lain2: '',
 * //   Class_Type: 'pagi',
 * //   should_on_the_lab: 'no',
 * //   rooms: 'CM-101',
 * // }
 * ```
 */
export function createCourseImportExportRow(
  source: CourseImportExportSource,
): CourseImportExportRow {
  return {
    Prodi: source.prodi?.name ?? '',
    Kelas: source.kelas,
    Kode_Matakuliah: source.code,
    Mata_Kuliah: source.name,
    SKS: source.sks,
    Jenis: source.jenis.toLowerCase() === 'wajib' ? 'wajib' : 'pilihan',
    Peserta: source.peserta,
    Kode_Dosen1: getLecturerCode(source.lecturers, 'PRIMARY_1'),
    Kode_Dosen2: getLecturerCode(source.lecturers, 'PRIMARY_2'),
    Kode_Dosen_Prodi_Lain1: getLecturerCode(source.lecturers, 'EXTERNAL_1'),
    Kode_Dosen_Prodi_Lain2: getLecturerCode(source.lecturers, 'EXTERNAL_2'),
    Class_Type: source.classType.toLowerCase() === 'sore' ? 'sore' : 'pagi',
    should_on_the_lab: source.shouldOnTheLab ? 'yes' : 'no',
    rooms: (source.rooms ?? []).map((item) => item.room.code).join(', '),
  };
}

/**
 * Provides sample course rows for the downloadable import template.
 *
 * The import service uses these rows as example spreadsheet content so users
 * can see the expected course contract, including program studi, lecturer
 * assignment columns, class type, lab flag, and comma-separated room values.
 *
 * @returns Example course rows aligned with `COURSE_IMPORT_EXPORT_HEADERS`.
 *
 * @example
 * ```ts
 * const rows = getCoursesTemplateRows();
 *
 * console.log(rows[0]);
 * // {
 * //   Prodi: 'Informatika',
 * //   Kelas: 'IF-3A',
 * //   Kode_Matakuliah: 'IF13KA14',
 * //   Mata_Kuliah: 'Kalkulus',
 * //   SKS: 3,
 * //   Jenis: 'wajib',
 * //   Peserta: 35,
 * //   Kode_Dosen1: 'NGT',
 * //   Kode_Dosen2: 'PAY',
 * //   Kode_Dosen_Prodi_Lain1: '',
 * //   Kode_Dosen_Prodi_Lain2: '',
 * //   Class_Type: 'pagi',
 * //   should_on_the_lab: 'no',
 * //   rooms: 'CM-101, CM-102',
 * // }
 * ```
 */
export function getCoursesTemplateRows(): CourseImportExportRow[] {
  return [
    {
      Prodi: 'Informatika',
      Kelas: 'IF-3A',
      Kode_Matakuliah: 'IF13KA14',
      Mata_Kuliah: 'Kalkulus',
      SKS: 3,
      Jenis: 'wajib',
      Peserta: 35,
      Kode_Dosen1: 'NGT',
      Kode_Dosen2: 'PAY',
      Kode_Dosen_Prodi_Lain1: '',
      Kode_Dosen_Prodi_Lain2: '',
      Class_Type: 'pagi',
      should_on_the_lab: 'no',
      rooms: 'CM-101, CM-102',
    },
    {
      Prodi: 'Informatika',
      Kelas: 'IF-3B',
      Kode_Matakuliah: 'IF13KA15',
      Mata_Kuliah: 'Algoritma',
      SKS: 3,
      Jenis: 'wajib',
      Peserta: 30,
      Kode_Dosen1: 'NGT',
      Kode_Dosen2: '',
      Kode_Dosen_Prodi_Lain1: 'EXT01',
      Kode_Dosen_Prodi_Lain2: '',
      Class_Type: 'sore',
      should_on_the_lab: 'yes',
      rooms: 'Lab-1, Lab-2',
    },
  ];
}
