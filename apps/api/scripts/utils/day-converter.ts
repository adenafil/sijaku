/**
 * Day name converter - ID to EN
 *
 * Worker expects English day names (Monday, Tuesday, etc.)
 * API returns Indonesian day names (Senin, Selasa, etc.)
 */

export const DAY_ID_TO_EN: Record<string, string> = {
  'Senin': 'Monday',
  'Selasa': 'Tuesday',
  'Rabu': 'Wednesday',
  'Kamis': 'Thursday',
  'Jumat': 'Friday',
  'Sabtu': 'Saturday',
  'Minggu': 'Sunday',
};

export const DAY_ENUM_TO_EN: Record<string, string> = {
  'MONDAY': 'Monday',
  'TUESDAY': 'Tuesday',
  'WEDNESDAY': 'Wednesday',
  'THURSDAY': 'Thursday',
  'FRIDAY': 'Friday',
  'SATURDAY': 'Saturday',
  'SUNDAY': 'Sunday',
  'SENIN': 'Monday',
  'SELASA': 'Tuesday',
  'RABU': 'Wednesday',
  'KAMIS': 'Thursday',
  'JUMAT': 'Friday',
  'SABTU': 'Saturday',
  'MINGGU': 'Sunday',
};

export function convertDayToEnglish(day: string): string {
  if (!day) return 'Monday';
  return DAY_ID_TO_EN[day] || DAY_ENUM_TO_EN[day] || day;
}

/**
 * Reverse mapping - EN to ID
 * For display purposes
 */
export const DAY_EN_TO_ID: Record<string, string> = {
  'Monday': 'Senin',
  'Tuesday': 'Selasa',
  'Wednesday': 'Rabu',
  'Thursday': 'Kamis',
  'Friday': 'Jumat',
  'Saturday': 'Sabtu',
  'Sunday': 'Minggu',
};

export function convertDayToIndonesian(day: string): string {
  if (!day) return 'Senin';
  return DAY_EN_TO_ID[day] || day;
}
