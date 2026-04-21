export const LECTURER_IMPORT_EXPORT_HEADERS = [
  'Prodi',
  'Code',
  'Name',
  'Prefered_Time',
  'Research_Day',
  'Transit_Time',
  'Max_Daily_Periods',
  'Prefered_Room',
] as const;

export type LecturerImportExportRow = {
  Prodi: string;
  Code: string;
  Name: string;
  Prefered_Time: string;
  Research_Day: string;
  Transit_Time: number;
  Max_Daily_Periods: number;
  Prefered_Room: string;
};

const DAY_TO_ENGLISH_MAP: Record<string, string> = {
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
  preferredTime: [
    'Prefered_Time',
    'Preferred_Time',
    'preferredTime',
    'preferred_time',
  ],
  researchDay: ['Research_Day', 'researchDay', 'research_day'],
  transitTime: ['Transit_Time', 'transitTime', 'transit_time'],
  maxDailyPeriods: [
    'Max_Daily_Periods',
    'maxDailyPeriods',
    'max_daily_periods',
  ],
  preferredRoom: [
    'Prefered_Room',
    'Preferred_Room',
    'preferredRoom',
    'preferred_room',
  ],
} as const;

type PreferredTimeSource = {
  day: string;
  startSlot: number;
  endSlot: number;
};

type LecturerImportExportSource = {
  prodi: {
    name: string;
  } | null;
  code: string;
  name: string;
  transitTime: number;
  maxDailyPeriods: number;
  preferredRoom?: string | null;
  researchDays?: Array<{ day: string }>;
  preferredTimes?: PreferredTimeSource[];
};

function slotToTimeLabel(slotBoundary: number) {
  if (slotBoundary >= 12) {
    return '17.00';
  }

  const totalMinutes = 7 * 60 + 30 + (slotBoundary - 1) * 50;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${String(hours).padStart(2, '0')}.${String(minutes).padStart(2, '0')}`;
}

export function formatDayForLecturerContract(day: string): string {
  return DAY_TO_ENGLISH_MAP[String(day ?? '').toUpperCase()] || String(day ?? '');
}

export function formatPreferredTimeForLecturerContract(
  time: PreferredTimeSource,
): string {
  return `${slotToTimeLabel(time.startSlot)} - ${slotToTimeLabel(time.endSlot + 1)} ${formatDayForLecturerContract(time.day)}`;
}

export function createLecturerImportExportRow(
  source: LecturerImportExportSource,
): LecturerImportExportRow {
  return {
    Prodi: source.prodi?.name ?? '',
    Code: source.code,
    Name: source.name,
    Prefered_Time: (source.preferredTimes ?? [])
      .map((time) => formatPreferredTimeForLecturerContract(time))
      .join(', '),
    Research_Day: (source.researchDays ?? [])
      .map((day) => formatDayForLecturerContract(day.day))
      .join(', '),
    Transit_Time: source.transitTime,
    Max_Daily_Periods: source.maxDailyPeriods,
    Prefered_Room: source.preferredRoom ?? '',
  };
}

export function getLecturerImportFieldAliases() {
  return CONTRACT_FIELD_ALIASES;
}

export function getLecturersTemplateRows(): LecturerImportExportRow[] {
  return [
    {
      Prodi: 'Informatika',
      Code: 'NGT',
      Name: 'Dr. Nama Lengkap',
      Prefered_Time: '07.30 - 17.00 Monday, 07.30 - 17.00 Tuesday',
      Research_Day: 'Friday',
      Transit_Time: 15,
      Max_Daily_Periods: 9,
      Prefered_Room: 'CM-206, CM-207, CM-Lab3',
    },
    {
      Prodi: 'Manajemen',
      Code: 'PAY',
      Name: 'Prof. Nama Lengkap 2',
      Prefered_Time: '08.20 - 16.10 Wednesday',
      Research_Day: 'Wednesday',
      Transit_Time: 10,
      Max_Daily_Periods: 6,
      Prefered_Room: 'CM-101',
    },
  ];
}
