/**
 * Defines the official column order for lecturer import/export spreadsheets.
 *
 * The import service uses this header list when generating lecturer template
 * files and export rows, so the resulting sheet matches the contract expected
 * by the lecturer import processor and its accepted field aliases.
 *
 * @returns A readonly list of lecturer spreadsheet headers in export order.
 *
 * @example
 * ```ts
 * const headers = [...LECTURER_IMPORT_EXPORT_HEADERS];
 *
 * // Passed to the Excel export builder for the dosen template/export sheet.
 * console.log(headers);
 * // [
 * //   'Prodi',
 * //   'Code',
 * //   'Name',
 * //   'Prefered_Time',
 * //   'Research_Day',
 * //   'Transit_Time',
 * //   'Max_Daily_Periods',
 * //   'Prefered_Room',
 * // ]
 * ```
 */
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

/**
 * Normalizes database and local day labels to the English labels used by the
 * lecturer import/export spreadsheet contract.
 *
 * `formatDayForLecturerContract` reads this map so values such as `MONDAY`
 * and `JUMAT` are exported consistently as `Monday` and `Friday` in lecturer
 * template rows, preferred-time labels, and research-day fields.
 *
 * @example
 * ```ts
 * formatDayForLecturerContract('MONDAY'); // 'Monday'
 * formatDayForLecturerContract('JUMAT'); // 'Friday'
 * ```
 */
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

function slotToStartTimeLabel(slot: number) {
  return SLOT_TIME_RANGES[slot - 1]?.start ?? SLOT_TIME_RANGES[0].start;
}

function slotToEndTimeLabel(slot: number) {
  return SLOT_TIME_RANGES[slot - 1]?.end ?? SLOT_TIME_RANGES[0].end;
}

/**
 * Formats a day label into the English wording used by lecturer import/export
 * spreadsheets.
 *
 * The helper normalizes the input to uppercase, looks it up in
 * `DAY_TO_ENGLISH_MAP`, and returns the original value when no mapping is
 * available. It is used when exporting lecturer research days and preferred
 * time ranges so both database enum values like `MONDAY` and local labels like
 * `JUMAT` become the contract format expected by the spreadsheet.
 *
 * @param day - Day label from database enums or localized source values.
 * @returns The English day label used in lecturer contract rows.
 *
 * @example
 * ```ts
 * formatDayForLecturerContract('MONDAY'); // 'Monday'
 * formatDayForLecturerContract('JUMAT'); // 'Friday'
 *
 * const row = createLecturerImportExportRow({
 *   prodi: { name: 'Informatika' },
 *   code: 'NGT',
 *   name: 'Dr. Nama',
 *   transitTime: 15,
 *   maxDailyPeriods: 9,
 *   researchDays: [{ day: 'FRIDAY' }],
 *   preferredTimes: [{ day: 'MONDAY', startSlot: 1, endSlot: 12 }],
 * });
 *
 * console.log(row.Research_Day); // 'Friday'
 * console.log(row.Prefered_Time); // '07.30 - 17.00 Monday'
 * ```
 */
export function formatDayForLecturerContract(day: string): string {
  return DAY_TO_ENGLISH_MAP[String(day ?? '').toUpperCase()] || String(day ?? '');
}

/**
 * Formats a lecturer preferred-time range into the spreadsheet contract used
 * by lecturer import/export files.
 *
 * The helper converts `startSlot` and `endSlot` into time labels using the
 * scheduler slot table, then appends the normalized English day label from
 * `formatDayForLecturerContract`. It is used when exporting
 * `preferredTimes` into the `Prefered_Time` column.
 *
 * @param time - Preferred-time source with day and slot boundaries.
 * @returns A formatted time range such as `07.30 - 17.00 Monday`.
 *
 * @example
 * ```ts
 * formatPreferredTimeForLecturerContract({
 *   day: 'MONDAY',
 *   startSlot: 1,
 *   endSlot: 12,
 * }); // '07.30 - 17.00 Monday'
 *
 * const row = createLecturerImportExportRow({
 *   prodi: { name: 'Informatika' },
 *   code: 'NGT',
 *   name: 'Dr. Nama',
 *   transitTime: 15,
 *   maxDailyPeriods: 9,
 *   preferredTimes: [{ day: 'MONDAY', startSlot: 1, endSlot: 12 }],
 * });
 *
 * console.log(row.Prefered_Time); // '07.30 - 17.00 Monday'
 * ```
 */
export function formatPreferredTimeForLecturerContract(
  time: PreferredTimeSource,
): string {
  return `${slotToStartTimeLabel(time.startSlot)} - ${slotToEndTimeLabel(time.endSlot)} ${formatDayForLecturerContract(time.day)}`;
}

/**
 * Creates one lecturer spreadsheet row in the official import/export contract
 * shape.
 *
 * The helper maps lecturer domain data into the fixed column structure defined
 * by `LECTURER_IMPORT_EXPORT_HEADERS`, formatting preferred times and research
 * days into the spreadsheet-friendly strings expected by the import template
 * and export flow.
 *
 * @param source - Lecturer data source from the database/export layer.
 * @returns A row object ready to be written into the lecturer import/export
 * sheet.
 *
 * @example
 * ```ts
 * const row = createLecturerImportExportRow({
 *   prodi: { name: 'Informatika' },
 *   code: 'NGT',
 *   name: 'Dr. Nama',
 *   transitTime: 15,
 *   maxDailyPeriods: 9,
 *   preferredRoom: 'CM-206',
 *   researchDays: [{ day: 'FRIDAY' }],
 *   preferredTimes: [{ day: 'MONDAY', startSlot: 1, endSlot: 12 }],
 * });
 *
 * console.log(row);
 * // {
 * //   Prodi: 'Informatika',
 * //   Code: 'NGT',
 * //   Name: 'Dr. Nama',
 * //   Prefered_Time: '07.30 - 17.00 Monday',
 * //   Research_Day: 'Friday',
 * //   Transit_Time: 15,
 * //   Max_Daily_Periods: 9,
 * //   Prefered_Room: 'CM-206',
 * // }
 * ```
 */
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

/**
 * Returns the field aliases used for lecturer import operations.
 * @returns a readonly object mapping lecturer import fields to their accepted header aliases.
 *
 * The lecturer import processor uses the aliases defined in `CONTRACT_FIELD_ALIASES`
 * to read values from imported Excel rows, so this helper provides a single source of truth
 * for the expected column headers and their variations.
 *
 * @example
 * ```ts
 * const aliases = getLecturerImportFieldAliases();
 *
 * console.log(aliases.code);
 * // ['Code', 'code']
 * ```
 */
export function getLecturerImportFieldAliases() {
  return CONTRACT_FIELD_ALIASES;
}

/**
 * Returns an array of template rows for the lecturer export sheet. so the almighty adminstrator can have a reference when creating the import file.
 * @returns An array of `LecturerImportExportRow` objects representing the template rows.
 */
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
