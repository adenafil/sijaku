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
  priority?: number;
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

function getLecturerCode(
  lecturers: CourseImportExportLecturer[] | undefined,
  lecturerType: CourseImportExportLecturer['lecturerType'],
): string {
  return lecturers?.find((item) => item.lecturerType === lecturerType)?.lecturer
    .code ?? '';
}

export function createCourseImportExportRow(
  source: CourseImportExportSource,
): CourseImportExportRow {
  const sortedRooms = [...(source.rooms ?? [])].sort(
    (left, right) => (left.priority ?? Number.MAX_SAFE_INTEGER)
      - (right.priority ?? Number.MAX_SAFE_INTEGER),
  );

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
    rooms: sortedRooms.map((item) => item.room.code).join(', '),
  };
}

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
