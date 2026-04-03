import React from 'react'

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

interface ScheduleEntry {
  startCol: number
  span: number
  name: string
  room: string
  teacher: string
  bgColor: string
  textColor?: string
  diagonal?: {
    color1: string
    color2: string
  }
}

interface DayData {
  label: string
  entries: ScheduleEntry[]
}

const dayNames: Record<string, string> = {
  Mo: 'Senin',
  Tu: 'Selasa',
  We: 'Rabu',
  Th: 'Kamis',
  Fr: 'Jumat',
  Sa: 'Sabtu',
}

const days: DayData[] = [
  {
    label: 'Mo',
    entries: [
      {
        startCol: 0,
        span: 4,
        name: 'K',
        room: 'G4 R1',
        teacher: 'NGT / TGR',
        bgColor: '',
        diagonal: { color1: '#C8C800', color2: '#00C8C8' },
      },
    ],
  },
  {
    label: 'Tu',
    entries: [
      {
        startCol: 3,
        span: 2,
        name: 'Pemrograman 1',
        room: 'Lab 2',
        teacher: 'MNI',
        bgColor: '#FF00FF',
      },
      {
        startCol: 6,
        span: 3,
        name: 'Pemrograman 1',
        room: 'Lab 2',
        teacher: 'MNI',
        bgColor: '#00C8C8',
      },
    ],
  },
  {
    label: 'We',
    entries: [
      {
        startCol: 6,
        span: 3,
        name: 'Statistika Dasar',
        room: 'G3 R4',
        teacher: 'FNH',
        bgColor: '#00C8C8',
      },
      {
        startCol: 10,
        span: 3,
        name: 'Matematika Diskret',
        room: 'G3 R4',
        teacher: 'NGT / MZF',
        bgColor: '',
        diagonal: { color1: '#C000C0', color2: '#00C000' },
      },
    ],
  },
  {
    label: 'Th',
    entries: [
      {
        startCol: 10,
        span: 2,
        name: 'Agama',
        room: 'G4 R1',
        teacher: 'MNF',
        bgColor: '#8B6914',
        textColor: '#FFFFFF',
      },
    ],
  },
  {
    label: 'Fr',
    entries: [
      {
        startCol: 6,
        span: 2,
        name: 'Pengantar Teknologi Informasi',
        room: 'G4 R2',
        teacher: 'NGT / TGR',
        bgColor: '#008080',
        textColor: '#FFFFFF',
      },
    ],
  },
  {
    label: 'Sa',
    entries: [],
  },
]

function ScheduleCell({ entry }: { entry: ScheduleEntry }) {
  const bgStyle: React.CSSProperties = entry.diagonal
    ? {
        background: `linear-gradient(to bottom right, ${entry.diagonal.color1} 50%, ${entry.diagonal.color2} 50%)`,
      }
    : { backgroundColor: entry.bgColor }

  const isShortName = entry.name.length <= 3
  const textColor = '#000000'

  return (
    <td colSpan={entry.span} className="border border-black p-0 align-top" style={bgStyle}>
      <div
        className="flex h-full min-h-[108px] flex-col justify-between px-1.5 py-1"
        style={{ color: textColor }}
      >
        <div className="flex-1 flex items-center justify-center">
          <span
            className={`text-center font-bold leading-tight ${
              isShortName ? 'text-[35px]' : 'text-[15px]'
            }`}
            style={{ color: textColor }}
          >
            {entry.name}
          </span>
        </div>
        <div className="flex w-full justify-between gap-1 text-[8px] leading-tight" style={{ color: textColor }}>
          <span className="font-semibold uppercase">{entry.room}</span>
          <span>{entry.teacher}</span>
        </div>
      </div>
    </td>
  )
}

function DayRow({ day, dayIndex }: { day: DayData; dayIndex: number }) {
  const entryStarts = new Map<number, ScheduleEntry>()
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
          <td
            key={col}
            rowSpan={days.length}
            className="border border-black bg-white p-0 align-middle"
          >
            <div className="flex items-center justify-center py-2">
              <span
                className="text-[30px] font-medium text-black"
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
    } else if (!occupied.has(col)) {
      cells.push(
        <td
          key={col}
          className="border border-black bg-[#FAFAFA]"
          style={{ minHeight: '80px' }}
        />
      )
      col++
    } else {
      col++
    }
  }

  return (
    <tr>
      <td
        className="border border-black bg-white p-0 text-center align-middle"
        style={{ width: '76px', color: '#000000' }}
      >
        <div className="flex min-h-[108px] flex-col items-center justify-center px-2">
          <span className="text-[28px] font-bold leading-none">{day.label}</span>
          <span className="mt-1 text-[10px] font-medium leading-none text-black">
            {dayNames[day.label]}
          </span>
        </div>
      </td>
      {cells}
    </tr>
  )
}

export default function Timetable() {
  return (
    <div className="min-h-screen p-4" style={{ backgroundColor: '#FFFFFF', color: '#000000' }}>
      {/* Header: logo left, title perfectly centered */}
      <div className="mb-2 grid grid-cols-[180px_1fr_180px] items-center">
        <div className="flex h-[56px] items-center justify-start">
          <img
            src="/logo_uisi.png"
            alt="Logo UISI"
            className="block h-full w-auto max-w-[170px] object-contain"
          />
        </div>
        <div className="text-center">
          <h1 className="text-lg font-bold leading-tight" style={{ color: '#000000' }}>
            Jadwal Kuliah Semester Genap T.A. 2025/2026
          </h1>
          <h2 className="mt-0.5 text-[34px] font-semibold leading-none tracking-wide" style={{ color: '#000000' }}>
            IF-1A
          </h2>
          <p className="text-[13px] font-semibold leading-none" style={{ color: '#000000' }}>
            UISI1
          </p>
        </div>
        <div aria-hidden className="h-[56px]" />
      </div>

      {/* Timetable */}
      <div className="overflow-x-auto border-2 border-black">
        <table
          className="border-collapse w-full table-fixed"
          style={{ minWidth: '1266px' }}
        >
          <colgroup>
            <col style={{ width: '76px' }} />
            {columns.map((c, i) => (
              <col
                key={i}
                style={{ width: '70px' }}
              />
            ))}
          </colgroup>

          <thead>
            <tr>
              <th
                className="border border-black"
                style={{ width: '76px', backgroundColor: '#F4F4F4' }}
              />
              {columns.map((col, i) => (
                <th
                  key={i}
                  className="border border-black px-1 py-1.5 text-center align-top"
                  style={{
                    backgroundColor: col.isBreak ? '#FFFFFF' : '#F4F4F4',
                    color: '#000000',
                  }}
                >
                  <div className="flex flex-col items-center">
                    <span
                      className={
                        col.isBreak
                          ? 'text-[12px] leading-tight font-semibold'
                          : 'text-[18px] font-bold leading-tight'
                      }
                    >
                      {col.label}
                    </span>
                    <span className="text-[9px] font-semibold leading-tight" style={{ color: '#000000' }}>
                      {col.time}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {days.map((day, i) => (
              <DayRow key={i} day={day} dayIndex={i} />
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div
        className="mt-2 flex justify-between border-t border-black/30 pt-1 text-[10px]"
        style={{ color: '#000000' }}
      >
        <span>Timetable generated: 26/09/2025</span>
        <span>ICT UISI</span>
      </div>
    </div>
  )
}
