import type { RequiredField } from '@/components/excel-import-dialog'

export const ROOM_REQUIRED_FIELDS: RequiredField[] = [
  { name: 'Code', description: 'Room code/identifier', example: 'CM-101' },
  {
    name: 'Name',
    description: 'Room name',
    example: 'Cendekia Merdeka 101',
  },
  {
    name: 'Type',
    description: 'Official values: theory or Lab Multimedia',
    example: 'Lab Multimedia',
  },
  { name: 'Capacity', description: 'Room capacity', example: '40' },
  { name: 'Location', description: 'Official values: A or B', example: 'B' },
]

export const ROOMS_IMPORT_DIALOG_DESCRIPTION =
  'Import room data from an Excel file (.xlsx or .xls). The uploaded file must follow the official room template columns: Code, Name, Type, Capacity, and Location.'
