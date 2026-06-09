export const COURSE_IMPORT_EXPORT_HEADERS = [
  'Prodi',
  'Kelas',
  'Kode_Matakuliah',
  'Mata_Kuliah',
  'SKS',
  'Jenis',
  'Peserta',
  'Lecturers',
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
  Lecturers: string;
  Class_Type: 'pagi' | 'sore';
  should_on_the_lab: 'yes' | 'no';
  rooms: string;
};

type CourseImportExportLecturer = {
  position: number;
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
  programStudis?: Array<{
    name: string;
  }>;
  courseClasses?: Array<{
    className: string;
    sortOrder: number;
    prodi?: {
      name: string;
    } | null;
  }>;
  classes?: Array<{
    className: string;
    sortOrder: number;
  }>;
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

function getLecturerCodes(lecturers: CourseImportExportLecturer[] | undefined): string {
  return (lecturers ?? [])
    .slice()
    .sort((left, right) => left.position - right.position)
    .map((item) => item.lecturer.code.trim())
    .filter((code) => code.length > 0)
    .join(', ');
}

function getProgramStudiNames(source: CourseImportExportSource): string {
  const seen = new Set<string>();
  const names = [
    ...(source.programStudis ?? []).map((item) => item.name),
    ...(source.courseClasses ?? []).map((item) => item.prodi?.name ?? ''),
  ]
    .map((value) => value.trim())
    .filter((value) => value.length > 0)
    .filter((value) => {
      const key = value.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  return names.join(', ');
}

export function createCourseImportExportRow(
  source: CourseImportExportSource,
): CourseImportExportRow {
  const orderedClasses = (source.classes ?? source.courseClasses ?? [])
    .slice()
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map((item) => item.className)
    .join(', ');

  return {
    Prodi: getProgramStudiNames(source),
    Kelas: orderedClasses || source.kelas,
    Kode_Matakuliah: source.code,
    Mata_Kuliah: source.name,
    SKS: source.sks,
    Jenis: source.jenis.toLowerCase() === 'wajib' ? 'wajib' : 'pilihan',
    Peserta: source.peserta,
    Lecturers: getLecturerCodes(source.lecturers),
    Class_Type: source.classType.toLowerCase() === 'sore' ? 'sore' : 'pagi',
    should_on_the_lab: source.shouldOnTheLab ? 'yes' : 'no',
    rooms: (source.rooms ?? []).map((item) => item.room.code).join(', '),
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
      Lecturers: 'NGT, PAY',
      Class_Type: 'pagi',
      should_on_the_lab: 'no',
      rooms: 'CM-101, CM-102',
    },
    {
      Prodi: 'Informatika',
      Kelas: 'IF-3B',
      Kode_Matakuliah: 'IF13KA15',
      Mata_Kuliah: 'Algoritma',
      SKS: 4,
      Jenis: 'pilihan',
      Peserta: 28,
      Lecturers: 'PAY, EXT01, EXT02',
      Class_Type: 'sore',
      should_on_the_lab: 'yes',
      rooms: 'LAB-201',
    },
  ];
}
