import React, { useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { CalendarDays } from 'lucide-react'

import { VersionEmptyState } from '@/components/version-empty-state'
import { useSchedules } from '@/integrations/api/schedules'
import { useGeneralSettings } from '@/integrations/api/settings'
import { getActiveSemesterLabel } from '@/lib/academic-version'
import { transformSchedulesToScheduleData } from '@/lib/schedule-transformer'
import type { ScheduleEntry as ScheduleDataEntry } from '@/lib/schedule-types'

const columns = [
  { label: '1', time: '7:30 - 8:20', isBreak: false },
  { label: '2', time: '8:20 - 9:10', isBreak: false },
  { label: '3', time: '9:10 - 10:00', isBreak: false },
  { label: '4', time: '10:00 - 10:50', isBreak: false },
  { label: '5', time: '10:50 - 11:40', isBreak: false },
  { label: 'Istirahat', time: '11:40 - 12:30', isBreak: true },
  { label: '6', time: '12:30 - 13:20', isBreak: false },
  { label: '7', time: '13:20 - 14:10', isBreak: false },
  { label: '8', time: '14:10 - 15:00', isBreak: false },
  { label: 'Istirahat', time: '15:00 - 15:30', isBreak: true },
  { label: '9', time: '15:30 - 16:20', isBreak: false },
  { label: '10', time: '16:20 - 17:10', isBreak: false },
  { label: '11', time: '17:10 - 18:00', isBreak: false },
  { label: 'Istirahat', time: '18:00 - 18:30', isBreak: true },
  { label: '12', time: '18:30 - 19:20', isBreak: false },
  { label: '13', time: '19:20 - 20:10', isBreak: false },
  { label: '14', time: '20:10 - 21:00', isBreak: false },
]

type DayKey = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday'

const dayLayout: Array<{ key: DayKey; label: string }> = [
  { key: 'Monday', label: 'Mo' },
  { key: 'Tuesday', label: 'Tu' },
  { key: 'Wednesday', label: 'We' },
  { key: 'Thursday', label: 'Th' },
  { key: 'Friday', label: 'Fr' },
  { key: 'Saturday', label: 'Sa' },
]

const A4_PAGE_WIDTH = '297mm'
const DAY_COLUMN_WIDTH = '30mm'
const SLOT_COLUMN_WIDTH = '15.5mm'
const TIMETABLE_MIN_WIDTH = '293.5mm'

interface TimetableCard {
  startCol: number
  span: number
  name: string
  room: string
  teacher: string
  classCode: string
  bgColor: string
  nameClass?: string
}

interface TimeColumn {
  label: string
  time: string
  isBreak: boolean
  startMinutes: number
  endMinutes: number
}

interface DayData {
  label: string
  key: DayKey
  entries: TimetableCard[]
}

interface TimetableProps {
  selectedClass?: string
  optimizationId?: string
  enforceBreakEmpty?: boolean
}

function parseSlotRange(timeRange: string) {
  const [startTime, endTime] = timeRange.split('-').map((item) => item.trim())
  return { startTime, endTime }
}

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

function hashString(value: string): number {
  let hash = 0
  for (let i = 0; i < value.length; i++) {
    hash = (hash << 5) - hash + value.charCodeAt(i)
    hash |= 0
  }
  return Math.abs(hash)
}

function buildCardColor(seed: string): string {
  const hash = hashString(seed)
  const hue = hash % 360
  const saturation = 62 + (hash % 12)
  const lightness = 74 + (hash % 6)
  return `hsl(${hue} ${saturation}% ${lightness}%)`
}

function classMatches(entryClass: string, selectedClass: string): boolean {
  return entryClass
    .split(',')
    .map((value) => value.trim())
    .includes(selectedClass)
}

function extractClasses(entries: ScheduleDataEntry[]): string[] {
  const classes = new Set<string>()

  for (const entry of entries) {
    for (const cls of entry.class.split(',')) {
      const normalized = cls.trim()
      if (normalized) classes.add(normalized)
    }
  }

  return Array.from(classes).sort()
}

function splitContiguousIndexes(indexes: number[]): Array<{ start: number; end: number }> {
  if (indexes.length === 0) return []

  const sorted = [...indexes].sort((a, b) => a - b)
  const segments: Array<{ start: number; end: number }> = []
  let start = sorted[0]!
  let end = sorted[0]!

  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i]!
    if (current === end + 1) {
      end = current
      continue
    }
    segments.push({ start, end })
    start = current
    end = current
  }

  segments.push({ start, end })
  return segments
}

function toTimetableCards(
  entry: ScheduleDataEntry,
  timeColumns: TimeColumn[],
): TimetableCard[] {
  const startMinutes = timeToMinutes(entry.timeSlot.startTime)
  const endMinutes = timeToMinutes(entry.timeSlot.endTime)
  const normalizedEnd = Math.max(endMinutes, startMinutes + 50)

  const occupiedNonBreakCols = timeColumns
    .map((column, index) => ({ column, index }))
    .filter(({ column }) => {
      if (column.isBreak) return false
      return startMinutes < column.endMinutes && normalizedEnd > column.startMinutes
    })
    .map(({ index }) => index)

  if (occupiedNonBreakCols.length === 0) return []

  const segments = splitContiguousIndexes(occupiedNonBreakCols)
  const seed = `${entry.classId}|${entry.className}|${entry.class}`
  const bgColor = buildCardColor(seed)

  return segments.map((segment) => ({
    startCol: segment.start,
    span: segment.end - segment.start + 1,
    name: entry.className,
    room: entry.room || '-',
    teacher: entry.lecturers.join(' / ') || '-',
    classCode: entry.class,
    bgColor,
  }))
}

function buildTimeColumns(): TimeColumn[] {
  return columns.map((column) => {
    const { startTime, endTime } = parseSlotRange(column.time)
    return {
      ...column,
      startMinutes: timeToMinutes(startTime),
      endMinutes: timeToMinutes(endTime),
    }
  })
}

function toSlotStartMap(timeColumns: TimeColumn[]): Map<string, number> {
  const map = new Map<string, number>()
  timeColumns.forEach((column, index) => {
    const { startTime } = parseSlotRange(column.time)
    map.set(startTime, index)
  })
  return map
}

function toLegacyFallbackCard(
  entry: ScheduleDataEntry,
  timeColumns: TimeColumn[],
): TimetableCard | null {
  const slotStartIndexMap = toSlotStartMap(timeColumns)
  const startCol = slotStartIndexMap.get(entry.timeSlot.startTime)
  if (startCol === undefined) return null
  const mappedEndIndex = slotStartIndexMap.get(entry.timeSlot.endTime)
  const durationMinutes = Math.max(
    50,
    timeToMinutes(entry.timeSlot.endTime) - timeToMinutes(entry.timeSlot.startTime),
  )
  const calculatedSpan = Math.max(1, Math.round(durationMinutes / 50))

  const rawSpan =
    mappedEndIndex !== undefined
      ? Math.max(1, mappedEndIndex - startCol)
      : calculatedSpan

  const maxSpan = Math.max(1, columns.length - startCol)
  const span = Math.min(rawSpan, maxSpan)

  return {
    startCol,
    span,
    name: entry.className,
    room: entry.room || '-',
    teacher: entry.lecturers.join(' / ') || '-',
    classCode: entry.class,
    bgColor: buildCardColor(`${entry.classId}|${entry.className}|${entry.class}`),
  }
}

function getNameTextClass(entry: TimetableCard): string {
  if (entry.nameClass) return entry.nameClass

  const compactLength = entry.name.replace(/\s+/g, ' ').trim().length

  if (entry.span <= 1) {
    if (compactLength >= 22) return 'text-[8px] leading-[1.05]'
    if (compactLength >= 16) return 'text-[9px] leading-tight'
    return 'text-[10px] leading-tight'
  }

  if (entry.span === 2) {
    if (compactLength >= 30) return 'text-[10px] leading-tight'
    if (compactLength >= 20) return 'text-[11px] leading-tight'
    return 'text-[12px] leading-tight'
  }

  if (compactLength > 30) return 'text-[12px] leading-tight'
  if (compactLength > 20) return 'text-[13px] leading-tight'
  return 'text-[14px] leading-none'
}

function getMetaTextClass(entry: TimetableCard): string {
  if (entry.span <= 1) return 'text-[7px] leading-tight'
  if (entry.span === 2) return 'text-[8px] leading-tight'
  return 'text-[8px] leading-tight'
}

function ScheduleCell({ entry }: { entry: TimetableCard }) {
  const isSingleBlock = entry.span <= 1

  return (
    <td
      colSpan={entry.span}
      className="border border-[#646464] p-0 align-top overflow-hidden"
      style={{ backgroundColor: entry.bgColor }}
    >
      <div className="flex min-h-[90px] flex-col justify-between px-1 py-1 text-black">
        <div className={`break-words [overflow-wrap:anywhere] ${isSingleBlock ? 'text-[7px] leading-tight' : 'text-[8px] leading-none'}`}>
          {entry.classCode}
        </div>

        <div className="flex flex-1 items-center justify-center px-1">
          <span
            className={`max-w-full text-center font-semibold ${getNameTextClass(entry)} break-words [overflow-wrap:anywhere]`}
            style={{ whiteSpace: 'pre-line' }}
          >
            {entry.name}
          </span>
        </div>

        <div className={`flex w-full items-end justify-between gap-1 ${getMetaTextClass(entry)}`}>
          <span
            title={entry.room}
            className={
              isSingleBlock
                ? 'min-w-0 max-w-[54%] text-left break-words [overflow-wrap:anywhere]'
                : 'min-w-0 flex-1 pr-1 break-words text-left [overflow-wrap:anywhere]'
            }
          >
            {entry.room}
          </span>
          <span
            title={entry.teacher}
            className={
              isSingleBlock
                ? 'min-w-0 max-w-[44%] text-right break-words [overflow-wrap:anywhere]'
                : 'min-w-0 flex-1 pl-1 break-words text-right [overflow-wrap:anywhere]'
            }
          >
            {entry.teacher}
          </span>
        </div>
      </div>
    </td>
  )
}

function DayRow({ day, dayIndex }: { day: DayData; dayIndex: number }) {
  const entryStarts = new Map<number, TimetableCard>()
  const occupied = new Set<number>()

  for (const entry of day.entries) {
    entryStarts.set(entry.startCol, entry)
    for (let i = entry.startCol; i < entry.startCol + entry.span; i++) {
      occupied.add(i)
    }
  }

  const cells: React.ReactNode[] = []
  let col = 0

  while (col < columns.length) {
    const entry = entryStarts.get(col)
    const isBreakColumn = columns[col]?.isBreak

    if (isBreakColumn) {
      if (dayIndex === 0) {
        cells.push(
          <td key={col} rowSpan={dayLayout.length} className="border border-[#646464]  p-0 align-middle">
            <div className="flex min-h-[540px] items-center justify-center">
              <span
                className="text-[47px] font-normal leading-none text-black"
                style={{
                  writingMode: 'vertical-rl',
                  textOrientation: 'mixed',
                  transform: 'rotate(180deg)',
                }}
              >
                Istirahat
              </span>
            </div>
          </td>
        )
      }

      col++
      continue
    }

    if (entry) {
      cells.push(<ScheduleCell key={col} entry={entry} />)
      col += entry.span
      continue
    }

    if (!occupied.has(col)) {
      cells.push(
        <td key={col} className="border border-[#646464] " style={{ minHeight: '90px' }} />,
      )
      col++
      continue
    }

    col++
  }

  return (
    <tr>
      <td
        className="border border-[#646464]  p-0 text-center align-middle"
        style={{ width: DAY_COLUMN_WIDTH }}
      >
        <div className="flex min-h-[90px] items-center justify-center">
          <span className="text-[43px] font-normal leading-none text-black">{day.label}</span>
        </div>
      </td>
      {cells}
    </tr>
  )
}

export default function Timetable({
  selectedClass,
  optimizationId,
  enforceBreakEmpty = true,
}: TimetableProps) {
  const navigate = useNavigate()
  const { data: generalSettings } = useGeneralSettings()
  const scheduleFilters = useMemo(() => {
    if (!optimizationId) return undefined
    return { optimizationId }
  }, [optimizationId])

  const { data: schedules } = useSchedules(scheduleFilters)

  const transformedEntries = useMemo(() => {
    if (!schedules) return []
    return transformSchedulesToScheduleData(schedules).schedule
  }, [schedules])

  const availableClasses = useMemo(
    () => extractClasses(transformedEntries),
    [transformedEntries],
  )

  const effectiveClass = useMemo(() => {
    if (selectedClass && availableClasses.includes(selectedClass)) {
      return selectedClass
    }
    if (selectedClass && !availableClasses.includes(selectedClass)) {
      return selectedClass
    }
    return availableClasses[0] || ''
  }, [selectedClass, availableClasses])

  const timeColumns = useMemo(() => buildTimeColumns(), [])

  const filteredEntries = useMemo(() => {
    if (!effectiveClass) return []
    return transformedEntries.filter((entry) => classMatches(entry.class, effectiveClass))
  }, [transformedEntries, effectiveClass])

  const days = useMemo<DayData[]>(() => {
    return dayLayout.map((day) => {
      const entries = filteredEntries
        .filter((entry) => entry.timeSlot.day === day.key)
        .flatMap((entry) => {
          if (enforceBreakEmpty) {
            const segmented = toTimetableCards(entry, timeColumns)
            if (segmented.length > 0) return segmented
          }

          const fallback = toLegacyFallbackCard(entry, timeColumns)
          return fallback ? [fallback] : []
        })
        .sort((a, b) => a.startCol - b.startCol)

      return {
        label: day.label,
        key: day.key,
        entries,
      }
    })
  }, [filteredEntries, timeColumns, enforceBreakEmpty])

  const generatedAt = useMemo(() => {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
    return formatter.format(new Date())
  }, [])
  const hasTimetableEntries = transformedEntries.length > 0

  return (
    <div className="min-h-screen  p-3" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <div className="mx-auto w-full" style={{ maxWidth: A4_PAGE_WIDTH }}>
        {!hasTimetableEntries ? (
          <div className="mb-4 text-left" style={{ fontFamily: 'system-ui, sans-serif' }}>
            <VersionEmptyState
              icon={CalendarDays}
              title={`Belum ada timetable untuk ${getActiveSemesterLabel(generalSettings)}`}
              description="Hasil cetak per kelas akan muncul setelah semester aktif memiliki data jadwal atau hasil optimasi. Jalankan optimasi semester ini atau periksa versi aktif sebelum mengekspor timetable."
              semesterLabel={getActiveSemesterLabel(generalSettings)}
              primaryActionLabel="Buka optimization"
              onPrimaryAction={() => {
                void navigate({ to: '/optimization' })
              }}
              settingsLabel="Periksa versi aktif"
            />
          </div>
        ) : null}

        <div className="mb-1 grid grid-cols-[140px_1fr_140px] items-start">
          <div className="flex h-[70px] items-start justify-start">
            <img src="/logo_uisi.png" alt="Logo UISI" className="h-[62px] w-auto object-contain" />
          </div>

          <div className="text-center text-black">
            <h1 className="text-[22px] font-semibold leading-none">
              {generalSettings?.pdfTitle ?? 'Jadwal Perkuliahan'}
            </h1>
            <h2 className="text-[30px] font-normal leading-none">{effectiveClass || '-'}</h2>
            <p className="text-[12px] font-normal leading-none">UISI1</p>
          </div>

          <div aria-hidden className="h-[70px]" />
        </div>

        <div className="w-full overflow-x-auto border-2 border-black">
          <table className="w-full border-collapse table-fixed" style={{ minWidth: TIMETABLE_MIN_WIDTH }}>
            <colgroup>
              <col style={{ width: DAY_COLUMN_WIDTH }} />
              {columns.map((_, i) => (
                <col key={i} style={{ width: SLOT_COLUMN_WIDTH }} />
              ))}
            </colgroup>

            <thead>
              <tr>
                <th className="border border-[#646464]" style={{ width: DAY_COLUMN_WIDTH }} />
                {columns.map((col, i) => (
                  <th key={i} className="border border-[#646464] px-1 py-0 text-center align-top text-black">
                    <div className="relative flex h-[66px] w-full items-center justify-center">
                      <span
                        className={
                          col.isBreak
                            ? 'text-[14px] font-normal leading-tight'
                            : 'text-[24px] font-normal leading-none'
                        }
                      >
                        {col.label}
                      </span>
                      <span className="absolute bottom-[2px] left-1/2 -translate-x-1/2 text-[9px] font-normal leading-tight whitespace-nowrap">
                        {col.time}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {days.map((day, i) => (
                <DayRow key={day.key} day={day} dayIndex={i} />
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-1 flex items-center justify-between text-[20px] text-black">
          <span>Timetable generated:{generatedAt}</span>
          <span>aSc Timetables</span>
        </div>
      </div>
    </div>
  )
}
