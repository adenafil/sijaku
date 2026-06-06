const SLOT_TIME_RANGES = [
  { start: '07.30', end: '08.20' },
  { start: '08.20', end: '09.10' },
  { start: '09.10', end: '10.00' },
  { start: '10.00', end: '10.50' },
  { start: '10.50', end: '11.40' },
  { start: '11.40', end: '12.30' },
  { start: '12.30', end: '13.20' },
  { start: '13.20', end: '14.10' },
  { start: '14.10', end: '15.00' },
  { start: '15.00', end: '15.30' },
  { start: '15.30', end: '16.20' },
  { start: '16.20', end: '17.00' },
  { start: '17.10', end: '18.00' },
  { start: '18.00', end: '18.30' },
  { start: '18.30', end: '19.20' },
  { start: '19.20', end: '20.10' },
  { start: '20.10', end: '21.00' },
] as const;

export const LECTURER_IMPORT_EXPORT_HEADERS = [
  'Prodi',
  'Code',
  'Name',
  'Unavailability',
] as const;

export type LecturerImportExportRow = {
  Prodi: string;
  Code: string;
  Name: string;
  Unavailability: string;
};

const DAY_TO_ENGLISH_MAP: Record<string, string> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
  SENIN: 'Monday',
  SELASA: 'Tuesday',
  RABU: 'Wednesday',
  KAMIS: 'Thursday',
  JUMAT: 'Friday',
  SABTU: 'Saturday',
  MINGGU: 'Sunday',
};

const CONTRACT_FIELD_ALIASES = {
  code: ['Code', 'code'],
  name: ['Name', 'name'],
  prodi: ['Prodi', 'prodi'],
  unavailability: ['Unavailability', 'unavailability'],
} as const;

type UnavailabilitySource = {
  day: string;
  startSlot: number;
  endSlot: number;
};

type LecturerImportExportSource = {
  prodi: { name: string } | null;
  code: string;
  name: string;
  unavailabilities?: UnavailabilitySource[];
};

function slotToStartTimeLabel(slot: number) {
  return SLOT_TIME_RANGES[slot - 1]?.start ?? SLOT_TIME_RANGES[0].start;
}

function slotToEndTimeLabel(slot: number) {
  return SLOT_TIME_RANGES[slot - 1]?.end ?? SLOT_TIME_RANGES[0].end;
}

export function formatDayForLecturerContract(day: string): string {
  return DAY_TO_ENGLISH_MAP[String(day ?? '').toUpperCase()] || String(day ?? '');
}

export function formatUnavailabilityForLecturerContract(
  item: UnavailabilitySource,
): string {
  return `${slotToStartTimeLabel(item.startSlot)} - ${slotToEndTimeLabel(item.endSlot)} ${formatDayForLecturerContract(item.day)}`;
}

export function createLecturerImportExportRow(
  source: LecturerImportExportSource,
): LecturerImportExportRow {
  return {
    Prodi: source.prodi?.name ?? '',
    Code: source.code,
    Name: source.name,
    Unavailability: (source.unavailabilities ?? [])
      .map((item) => formatUnavailabilityForLecturerContract(item))
      .join(', '),
  };
}

export function getLecturerImportFieldAliases() {
  return CONTRACT_FIELD_ALIASES;
}

export function getLecturersTemplateRows(): LecturerImportExportRow[] {
  return [
    {
      Prodi: 'Magister Manajemen',
      Code: 'RPA',
      Name: 'Dr. Contoh Dosen',
      Unavailability:
        '18.30 - 21.00 Thursday, 18.30 - 21.00 Friday, 07.30 - 16.20 Saturday',
    },
    {
      Prodi: 'Informatika',
      Code: 'NGT',
      Name: 'Dr. Nama Lengkap',
      Unavailability: '07.30 - 09.10 Monday, 13.20 - 15.00 Wednesday',
    },
  ];
}
