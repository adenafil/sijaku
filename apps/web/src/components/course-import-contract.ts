import type { RequiredField } from '@/components/excel-import-dialog'

type CourseImportField = {
  label: string
  aliases: string[]
  description: string
  example: string
  required: boolean
}

const courseImportFields: CourseImportField[] = [
  {
    label: 'Prodi',
    aliases: ['prodi'],
    description: 'Nama program studi',
    example: 'Informatika',
    required: true,
  },
  {
    label: 'Kelas',
    aliases: ['kelas'],
    description: 'Satu atau beberapa kelas, pisahkan dengan koma',
    example: 'TL-1A, TL-1B',
    required: true,
  },
  {
    label: 'Kode_Matakuliah',
    aliases: ['kodeMatakuliah'],
    description: 'Kode matakuliah',
    example: 'IF13KA14',
    required: true,
  },
  {
    label: 'Mata_Kuliah',
    aliases: ['mataKuliah'],
    description: 'Nama matakuliah',
    example: 'Kalkulus',
    required: true,
  },
  {
    label: 'SKS',
    aliases: ['sks'],
    description: 'Jumlah SKS',
    example: '3',
    required: true,
  },
  {
    label: 'Jenis',
    aliases: ['jenis'],
    description: 'Gunakan wajib atau pilihan',
    example: 'wajib',
    required: false,
  },
  {
    label: 'Peserta',
    aliases: ['peserta'],
    description: 'Jumlah peserta',
    example: '35',
    required: false,
  },
  {
    label: 'Kode_Dosen1',
    aliases: ['kodeDosen1'],
    description: 'Kode dosen utama pertama',
    example: 'NGT',
    required: false,
  },
  {
    label: 'Kode_Dosen2',
    aliases: ['kodeDosen2'],
    description: 'Kode dosen utama kedua',
    example: 'PAY',
    required: false,
  },
  {
    label: 'Kode_Dosen_Prodi_Lain1',
    aliases: ['kodeDosenProdiLain1'],
    description: 'Kode dosen luar prodi pertama',
    example: 'EXT01',
    required: false,
  },
  {
    label: 'Kode_Dosen_Prodi_Lain2',
    aliases: ['kodeDosenProdiLain2'],
    description: 'Kode dosen luar prodi kedua',
    example: 'EXT02',
    required: false,
  },
  {
    label: 'Class_Type',
    aliases: ['classType'],
    description: 'Gunakan pagi atau sore',
    example: 'pagi',
    required: false,
  },
  {
    label: 'should_on_the_lab',
    aliases: ['shouldOnTheLab'],
    description: 'Gunakan yes/no',
    example: 'no',
    required: false,
  },
  {
    label: 'rooms',
    aliases: ['rooms'],
    description: 'Daftar kode ruangan, pisahkan dengan koma',
    example: 'CM-101, CM-102',
    required: false,
  },
]

function toFieldName(field: CourseImportField) {
  return [field.label, ...field.aliases]
    .filter((value, index, values) => values.indexOf(value) === index)
    .join(' / ')
}

export const courseRequiredFields: RequiredField[] = courseImportFields.map((field) => ({
  name: toFieldName(field),
  description: `${field.required ? 'Required' : 'Optional'}: ${field.description}`,
  example: field.example,
}))
