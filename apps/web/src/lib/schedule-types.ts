export interface TimeSlot {
  period: number
  day: string
  startTime: string
  endTime: string
}

export interface ScheduleEntry {
  classId: string
  className: string
  class: string
  prodi: string
  lecturers: string[]
  room: string
  timeSlot: TimeSlot
  sks: number
  needsLab: boolean
  participants: number
  classType: 'pagi' | 'sore'
  prayerTimeAdded: number
  isOverflowToLab: boolean
  _meta?: {
    scheduleId?: string
    courseId: string
    lecturerId: string
    roomId?: string
    optimizationId: string | null
    repairIssueId?: string
  }
}

export interface ScheduleData {
  fitness: number
  hardViolations: number
  softViolations: number
  iterations: number
  schedule: ScheduleEntry[]
}

export interface ProdiPaletteItem {
  id: string
  legendLabel: string
  aliases: string[]
  color: {
    bg: string
    border: string
    text: string
    badge: string
  }
}

export function normalizeProdiName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('id-ID')
}

export const PRODI_PALETTE: ProdiPaletteItem[] = [
  {
    id: 'informatika',
    legendLabel: 'S1 Informatika',
    aliases: ['Informatika', 'INFORMATIKA', 'S1 Informatika'],
    color: {
      bg: 'bg-violet-500/10',
      border: 'border-l-violet-500',
      text: 'text-violet-700 dark:text-violet-300',
      badge: 'bg-violet-500/10 border-violet-500/30 text-violet-700 dark:text-violet-300',
    },
  },
  {
    id: 'sistem-informasi',
    legendLabel: 'S1 Sistem Informasi',
    aliases: ['Sistem Informasi', 'SISTEM INFORMASI', 'S1 Sistem Informasi'],
    color: {
      bg: 'bg-cyan-500/10',
      border: 'border-l-cyan-500',
      text: 'text-cyan-700 dark:text-cyan-300',
      badge: 'bg-cyan-500/10 border-cyan-500/30 text-cyan-700 dark:text-cyan-300',
    },
  },
  {
    id: 'manajemen',
    legendLabel: 'S1 Manajemen',
    aliases: ['Manajemen', 'MANAJEMEN', 'S1 Manajemen'],
    color: {
      bg: 'bg-blue-500/10',
      border: 'border-l-blue-500',
      text: 'text-blue-700 dark:text-blue-300',
      badge: 'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-300',
    },
  },
  {
    id: 'magister-manajemen',
    legendLabel: 'S2 Manajemen',
    aliases: ['Magister Manajemen', 'S2 Manajemen', 'S2 Manajemen/Magister Manajemen', 'MAGISTER MANAJEMEN'],
    color: {
      bg: 'bg-indigo-500/10',
      border: 'border-l-indigo-500',
      text: 'text-indigo-700 dark:text-indigo-300',
      badge: 'bg-indigo-500/10 border-indigo-500/30 text-indigo-700 dark:text-indigo-300',
    },
  },
  {
    id: 'akuntansi',
    legendLabel: 'S1 Akuntansi',
    aliases: ['Akuntansi', 'AKUNTANSI', 'S1 Akuntansi'],
    color: {
      bg: 'bg-amber-500/10',
      border: 'border-l-amber-500',
      text: 'text-amber-800 dark:text-amber-300',
      badge: 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300',
    },
  },
  {
    id: 'ekonomi-syariah',
    legendLabel: 'S1 Ekonomi Syariah',
    aliases: ['Ekonomi Syariah', 'EKONOMI SYARIAH', 'S1 Ekonomi Syariah'],
    color: {
      bg: 'bg-emerald-500/10',
      border: 'border-l-emerald-500',
      text: 'text-emerald-700 dark:text-emerald-300',
      badge: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300',
    },
  },
  {
    id: 'teknik-kimia',
    legendLabel: 'S1 Teknik Kimia',
    aliases: ['Teknik Kimia', 'TEKNIK KIMIA', 'S1 Teknik Kimia'],
    color: {
      bg: 'bg-orange-500/10',
      border: 'border-l-orange-500',
      text: 'text-orange-800 dark:text-orange-300',
      badge: 'bg-orange-500/10 border-orange-500/30 text-orange-800 dark:text-orange-300',
    },
  },
  {
    id: 'teknik-logistik',
    legendLabel: 'S1 Teknik Logistik',
    aliases: ['Teknik Logistik', 'TEKNIK LOGISTIK', 'S1 Teknik Logistik'],
    color: {
      bg: 'bg-rose-500/10',
      border: 'border-l-rose-500',
      text: 'text-rose-700 dark:text-rose-300',
      badge: 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300',
    },
  },
  {
    id: 'manajemen-rekayasa',
    legendLabel: 'S1 Manajemen Rekayasa',
    aliases: ['Manajemen Rekayasa', 'MANAJEMEN REKAYASA', 'S1 Manajemen Rekayasa'],
    color: {
      bg: 'bg-teal-500/10',
      border: 'border-l-teal-500',
      text: 'text-teal-700 dark:text-teal-300',
      badge: 'bg-teal-500/10 border-teal-500/30 text-teal-700 dark:text-teal-300',
    },
  },
  {
    id: 'desain-komunikasi-visual',
    legendLabel: 'S1 Desain Komunikasi Visual',
    aliases: ['Desain Komunikasi Visual', 'DESAIN KOMUNIKASI VISUAL', 'S1 Desain Komunikasi Visual'],
    color: {
      bg: 'bg-pink-500/10',
      border: 'border-l-pink-500',
      text: 'text-pink-700 dark:text-pink-300',
      badge: 'bg-pink-500/10 border-pink-500/30 text-pink-700 dark:text-pink-300',
    },
  },
  {
    id: 'teknologi-industri-pertanian',
    legendLabel: 'S1 Teknologi Industri Pertanian',
    aliases: ['Teknologi Industri Pertanian', 'TEKNOLOGI INDUSTRI PERTANIAN', 'S1 Teknologi Industri Pertanian'],
    color: {
      bg: 'bg-lime-500/10',
      border: 'border-l-lime-500',
      text: 'text-lime-800 dark:text-lime-300',
      badge: 'bg-lime-500/10 border-lime-500/30 text-lime-800 dark:text-lime-300',
    },
  },
]

export const DEFAULT_PRODI_COLOR = {
  bg: 'bg-muted/50',
  border: 'border-l-muted-foreground',
  text: 'text-muted-foreground',
  badge: 'bg-muted/50 border-border text-muted-foreground',
}

const PRODI_ALIAS_TO_ITEM = new Map(
  PRODI_PALETTE.flatMap((item) =>
    item.aliases.map((alias) => [normalizeProdiName(alias), item] as const),
  ),
)

export const PRODI_COLORS: Record<string, ProdiPaletteItem['color']> = Object.fromEntries(
  PRODI_PALETTE.flatMap((item) => item.aliases.map((alias) => [alias, item.color] as const)),
)

export const getProdiPaletteItem = (prodi: string) =>
  PRODI_ALIAS_TO_ITEM.get(normalizeProdiName(prodi)) ?? null

export const getCanonicalProdiLabel = (prodi: string) => {
  return getProdiPaletteItem(prodi)?.legendLabel ?? prodi
}

export const getProdiColor = (prodi: string) => {
  return getProdiPaletteItem(prodi)?.color ?? DEFAULT_PRODI_COLOR
}

export const getProdiLegendItems = () =>
  PRODI_PALETTE.map((item) => ({
    id: item.id,
    label: item.legendLabel,
    className: item.color.badge,
  }))

// Time slots based on the schedule
export const TIME_SLOTS = [
  { label: '07:30-08:20', start: '07:30', end: '08:20' },
  { label: '08:20-09:10', start: '08:20', end: '09:10' },
  { label: '09:10-10:00', start: '09:10', end: '10:00' },
  { label: '10:00-10:50', start: '10:00', end: '10:50' },
  { label: '10:50-11:40', start: '10:50', end: '11:40' },
  { label: '11:40-12:30', start: '11:40', end: '12:30' },
  { label: '12:30-13:20', start: '12:30', end: '13:20' },
  { label: '13:20-14:10', start: '13:20', end: '14:10' },
  { label: '14:10-15:00', start: '14:10', end: '15:00' },
  { label: '15:00-15:30', start: '15:00', end: '15:30' },
  { label: '15:30-16:20', start: '15:30', end: '16:20' },
  { label: '16:20-17:10', start: '16:20', end: '17:10' },
  { label: '17:10-18:00', start: '17:10', end: '18:00' },
  { label: '18:00-18:30', start: '18:00', end: '18:30' },
  { label: '18:30-19:20', start: '18:30', end: '19:20' },
  { label: '19:20-20:10', start: '19:20', end: '20:10' },
  { label: '20:10-21:00', start: '20:10', end: '21:00' },
]

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const

// Helper to calculate time slot row span based on SKS
export const calculateRowSpan = (sks: number): number => {
  // Each SKS is roughly 50 minutes, each row is 50 minutes
  return sks
}

// Helper to get starting row index based on start time
export const getStartRowIndex = (startTime: string): number => {
  const index = TIME_SLOTS.findIndex(slot => slot.start === startTime)
  return index >= 0 ? index : 0
}

// Check if time overlaps with prayer time (dzuhur: 11:40-12:30)
export const hasOverlapWithPrayerTime = (startTime: string, endTime: string): boolean => {
  const prayerStart = '11:40'
  const prayerEnd = '12:30'
  return startTime < prayerEnd && endTime > prayerStart
}
