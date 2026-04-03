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
  classCode: string
  bgColor: string
  diagonal?: {
    color1: string
    color2: string
  }
  nameClass?: string
}

interface DayData {
  label: string
  entries: ScheduleEntry[]
}

const days: DayData[] = [
  {
    label: 'Mo',
    entries: [
      {
        startCol: 6,
        span: 3,
        name: 'Ekspor Impor',
        room: 'CM 208',
        teacher: 'WND',
        classCode: 'TL-6A',
        bgColor: '#E8B9BA',
      },
      {
        startCol: 11,
        span: 2,
        name: 'Manajemen\nMutu',
        room: 'CM 202',
        teacher: 'MKR',
        classCode: 'TL-6A',
        bgColor: '#AA0042',
      },
      {
        startCol: 14,
        span: 1,
        name: 'Manajemen\nMutu',
        room: 'CM 202',
        teacher: 'MKR',
        classCode: 'TL-6A',
        bgColor: '#AA0042',
        nameClass: 'text-[9px] leading-tight',
      },
    ],
  },
  {
    label: 'Tu',
    entries: [
      {
        startCol: 0,
        span: 2,
        name: 'Enterprise\nResource\nPlanning',
        room: 'Lab CM 206',
        teacher: 'MFI',
        classCode: 'TL-6A',
        bgColor: '#C8C400',
      },
      {
        startCol: 2,
        span: 3,
        name: 'Perancangan Sistem\nInformasi Logistik',
        room: 'Lab CM 201',
        teacher: 'MFI',
        classCode: 'TL-6A/TL-8A',
        bgColor: '#C8C400',
      },
    ],
  },
  {
    label: 'We',
    entries: [
      {
        startCol: 0,
        span: 2,
        name: 'Agama',
        room: 'CM 202',
        teacher: 'MHA',
        classCode: 'TL-4A/TL-6A',
        bgColor: '#74AFE6',
      },
      {
        startCol: 2,
        span: 3,
        name: 'Bahasa Inggris',
        room: 'CM 202',
        teacher: 'IKN',
        classCode: 'TL-2A/TL-2B/TL-4A/TL-6A',
        bgColor: '#D50000',
      },
      {
        startCol: 10,
        span: 3,
        name: 'Retail SCM',
        room: 'CM 203',
        teacher: 'PMN',
        classCode: 'TL-6A/TL-8A',
        bgColor: '#D5A300',
      },
    ],
  },
  {
    label: 'Th',
    entries: [
      {
        startCol: 6,
        span: 3,
        name: 'Perancangan Sistem\nTransportasi Udara',
        room: 'Lab CM 301',
        teacher: 'LKT',
        classCode: 'TL-6A',
        bgColor: '#00F190',
      },
      {
        startCol: 10,
        span: 3,
        name: 'Proyek Pemasaran\nLogistik',
        room: 'CM 103',
        teacher: 'RNU / RRD',
        classCode: 'TL-6A',
        bgColor: '',
        diagonal: {
          color1: '#666666',
          color2: '#B8B8DF',
        },
      },
    ],
  },
  {
    label: 'Fr',
    entries: [
      {
        startCol: 0,
        span: 3,
        name: 'Keselamatan Dan\nKesehatan Kerja',
        room: 'CM 205',
        teacher: 'UAG',
        classCode: 'TL-6A/TL-8A',
        bgColor: '#CC34A4',
      },
      {
        startCol: 7,
        span: 2,
        name: 'Pengambilan\nKeputusan\nMulti Kriteria',
        room: 'CM 202',
        teacher: 'LKT',
        classCode: 'TL-4A/TL-6A',
        bgColor: '#1BF28E',
      },
      {
        startCol: 10,
        span: 1,
        name: 'Pengambilan\nKeputusan\ndan Multi\nKriteria',
        room: 'CM 202',
        teacher: 'LKT',
        classCode: 'TL-4A/TL-6A',
        bgColor: '#1BF28E',
        nameClass: 'text-[8px] leading-tight',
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

  const autoTextClass =
    entry.name.length > 28
      ? 'text-[15px] leading-tight'
      : entry.name.length > 18
        ? 'text-[15px] leading-tight'
        : 'text-[14px] leading-none'

  return (
    <td colSpan={entry.span} className="border border-[#646464] p-0 align-top" style={bgStyle}>
      <div className="flex min-h-[90px] flex-col justify-between px-1 py-1 text-black">
        <div className="text-[8px] leading-none">{entry.classCode}</div>

        <div className="flex flex-1 items-center justify-center px-1">
          <span
            className={`text-center font-bold ${entry.nameClass || autoTextClass}`}
            style={{ whiteSpace: 'pre-line' }}
          >
            {entry.name}
          </span>
        </div>

        <div className="flex w-full justify-between gap-1 text-[8px] leading-tight">
          <span>{entry.room}</span>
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
          <td key={col} rowSpan={days.length} className="border border-[#646464]  p-0 align-middle">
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
        <td key={col} className="border border-[#646464] " style={{ minHeight: '90px' }} />
      )
      col++
      continue
    }

    col++
  }

  return (
    <tr>
      <td className="border border-[#646464]  p-0 text-center align-middle" style={{ width: '100px' }}>
        <div className="flex min-h-[90px] items-center justify-center">
          <span className="text-[43px] font-normal leading-none text-black">{day.label}</span>
        </div>
      </td>
      {cells}
    </tr>
  )
}

export default function Timetable() {
  return (
    <div className="min-h-screen p-3" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <div className="mx-auto max-w-[1024px]">
        <div className="mb-1 grid grid-cols-[140px_1fr_140px] items-start">
          <div className="flex h-[70px] items-start justify-start">
            <img src="/logo_uisi.png" alt="Logo UISI" className="h-[62px] w-auto object-contain" />
          </div>

          <div className="text-center text-black">
            <h1 className="text-[22px] font-semibold leading-none">Jadwal Perkuliahan TA 2025-2026 Genap</h1>
            <h2 className="text-[30px] font-normal leading-none">TL-6A</h2>
            <p className="text-[12px] font-normal leading-none">UISI1</p>
          </div>

          <div aria-hidden className="h-[70px]" />
        </div>

        <div className="border-2 border-black ">
          <table className="w-full border-collapse table-fixed" style={{ minWidth: '1001px' }}>
            <colgroup>
              <col style={{ width: '100px' }} />
              {columns.map((_, i) => (
                <col key={i} style={{ width: '53px' }} />
              ))}
            </colgroup>

            <thead>
              <tr>
                <th className="border border-[#646464] " style={{ width: '100px' }} />
                {columns.map((col, i) => (
                  <th key={i} className="border border-[#646464]  px-1 py-0 text-center align-top text-black">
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
                <DayRow key={i} day={day} dayIndex={i} />
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-1 flex items-center justify-between text-[20px] text-black">
          <span>Timetable generated:01/04/2026</span>
          <span>aSc Timetables</span>
        </div>
      </div>
    </div>
  )
}
