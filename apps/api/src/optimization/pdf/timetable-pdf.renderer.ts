interface TimetableColumn {
  label: string;
  time: string;
  isBreak: boolean;
  startMinutes: number;
  endMinutes: number;
}

type DayKey =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday';

interface DayLayout {
  key: DayKey;
  label: string;
}

export interface TimetablePdfEntry {
  className: string;
  courseCode: string;
  courseName: string;
  roomCode: string;
  lecturerCodes: string[];
  day: string;
  startTime: string;
  endTime: string;
}

export interface TimetablePdfClassPage {
  className: string;
  entries: TimetablePdfEntry[];
}

export interface RenderTimetablePdfInput {
  optimizationId: string;
  optimizationName: string;
  generatedAt: Date;
  classes: TimetablePdfClassPage[];
}

interface TimetableCard {
  startCol: number;
  span: number;
  courseCode: string;
  courseName: string;
  roomCode: string;
  lecturerCodes: string[];
  bgColor: string;
}

const DAY_LAYOUT: DayLayout[] = [
  { key: 'Monday', label: 'Mo' },
  { key: 'Tuesday', label: 'Tu' },
  { key: 'Wednesday', label: 'We' },
  { key: 'Thursday', label: 'Th' },
  { key: 'Friday', label: 'Fr' },
  { key: 'Saturday', label: 'Sa' },
];

const DAY_NORMALIZATION_MAP: Record<string, DayKey> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
  SATURDAY: 'Saturday',
  Monday: 'Monday',
  Tuesday: 'Tuesday',
  Wednesday: 'Wednesday',
  Thursday: 'Thursday',
  Friday: 'Friday',
  Saturday: 'Saturday',
};

const RAW_COLUMNS = [
  { label: '1', time: '07:30 - 08:20', isBreak: false },
  { label: '2', time: '08:20 - 09:10', isBreak: false },
  { label: '3', time: '09:10 - 10:00', isBreak: false },
  { label: '4', time: '10:00 - 10:50', isBreak: false },
  { label: '5', time: '10:50 - 11:40', isBreak: false },
  { label: 'Break', time: '11:40 - 12:30', isBreak: true },
  { label: '6', time: '12:30 - 13:20', isBreak: false },
  { label: '7', time: '13:20 - 14:10', isBreak: false },
  { label: '8', time: '14:10 - 15:00', isBreak: false },
  { label: 'Break', time: '15:00 - 15:30', isBreak: true },
  { label: '9', time: '15:30 - 16:20', isBreak: false },
  { label: '10', time: '16:20 - 17:10', isBreak: false },
  { label: '11', time: '17:10 - 18:00', isBreak: false },
  { label: 'Break', time: '18:00 - 18:30', isBreak: true },
  { label: '12', time: '18:30 - 19:20', isBreak: false },
  { label: '13', time: '19:20 - 20:10', isBreak: false },
  { label: '14', time: '20:10 - 21:00', isBreak: false },
] as const;

const TIME_COLUMNS: TimetableColumn[] = RAW_COLUMNS.map((column) => {
  const [startTime, endTime] = column.time
    .split('-')
    .map((part) => part.trim());
  return {
    ...column,
    startMinutes: timeToMinutes(startTime),
    endMinutes: timeToMinutes(endTime),
  };
});

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function hashString(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index++) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }
  return Math.abs(hash);
}

function buildCardColor(seed: string): string {
  const hash = hashString(seed);
  const hue = hash % 360;
  const saturation = 62 + (hash % 12);
  const lightness = 74 + (hash % 6);
  return `hsl(${hue} ${saturation}% ${lightness}%)`;
}

function splitContiguousIndexes(
  indexes: number[],
): Array<{ start: number; end: number }> {
  if (indexes.length === 0) return [];

  const sorted = [...indexes].sort((left, right) => left - right);
  const segments: Array<{ start: number; end: number }> = [];
  let start = sorted[0];
  let end = sorted[0];

  for (let index = 1; index < sorted.length; index++) {
    const current = sorted[index];
    if (current === end + 1) {
      end = current;
      continue;
    }

    segments.push({ start, end });
    start = current;
    end = current;
  }

  segments.push({ start, end });
  return segments;
}

function normalizeDay(day: string): DayKey | null {
  return DAY_NORMALIZATION_MAP[day] ?? null;
}

function toCards(entry: TimetablePdfEntry): TimetableCard[] {
  const startMinutes = timeToMinutes(entry.startTime);
  const endMinutes = timeToMinutes(entry.endTime);
  const normalizedEnd = Math.max(endMinutes, startMinutes + 50);

  const occupiedNonBreakColumns = TIME_COLUMNS.map((column, index) => ({
    column,
    index,
  }))
    .filter(({ column }) => {
      if (column.isBreak) return false;
      return (
        startMinutes < column.endMinutes && normalizedEnd > column.startMinutes
      );
    })
    .map(({ index }) => index);

  if (occupiedNonBreakColumns.length === 0) {
    return [];
  }

  const segments = splitContiguousIndexes(occupiedNonBreakColumns);
  const seed = `${entry.courseCode}|${entry.courseName}|${entry.className}`;

  return segments.map((segment) => ({
    startCol: segment.start,
    span: segment.end - segment.start + 1,
    courseCode: entry.courseCode,
    courseName: entry.courseName,
    roomCode: entry.roomCode,
    lecturerCodes: entry.lecturerCodes,
    bgColor: buildCardColor(seed),
  }));
}

function renderCardCell(entry: TimetableCard): string {
  const roomCode = escapeHtml(entry.roomCode || '-');
  const lecturers = escapeHtml(entry.lecturerCodes.join(' / ') || '-');

  return `<td class="slot-cell card-cell" colspan="${entry.span}" style="background-color: ${entry.bgColor};">
      <div class="card-content">
        <div class="card-course-code">${escapeHtml(entry.courseCode)}</div>
        <div class="card-course-name">${escapeHtml(entry.courseName)}</div>
        <div class="card-meta">
          <span>${roomCode}</span>
          <span>${lecturers}</span>
        </div>
      </div>
    </td>`;
}

function renderDayRow(day: DayLayout, entries: TimetableCard[]): string {
  const entryStarts = new Map<number, TimetableCard>();
  entries.forEach((entry) => {
    if (!entryStarts.has(entry.startCol)) {
      entryStarts.set(entry.startCol, entry);
    }
  });

  const cells: string[] = [];
  let column = 0;

  while (column < TIME_COLUMNS.length) {
    const currentColumn = TIME_COLUMNS[column];
    if (currentColumn.isBreak) {
      cells.push('<td class="slot-cell break-cell">Break</td>');
      column += 1;
      continue;
    }

    const entry = entryStarts.get(column);
    if (entry) {
      cells.push(renderCardCell(entry));
      column += entry.span;
      continue;
    }

    cells.push('<td class="slot-cell empty-cell"></td>');
    column += 1;
  }

  return `<tr>
      <td class="day-cell">${day.label}</td>
      ${cells.join('')}
    </tr>`;
}

function renderClassPage(
  classPage: TimetablePdfClassPage,
  context: {
    generatedAt: string;
    optimizationName: string;
    optimizationId: string;
  },
): string {
  const normalizedEntries = classPage.entries
    .map((entry) => ({ ...entry, normalizedDay: normalizeDay(entry.day) }))
    .filter((entry): entry is TimetablePdfEntry & { normalizedDay: DayKey } =>
      Boolean(entry.normalizedDay),
    );

  const dayRows = DAY_LAYOUT.map((day) => {
    const cards = normalizedEntries
      .filter((entry) => entry.normalizedDay === day.key)
      .flatMap((entry) => toCards(entry))
      .sort((left, right) => left.startCol - right.startCol);

    return renderDayRow(day, cards);
  });

  const headerColumns = TIME_COLUMNS.map((column) => {
    const kindClass = column.isBreak
      ? 'header-label break-label'
      : 'header-label';
    return `<th class="slot-header ${column.isBreak ? 'break-header' : ''}">
        <div class="slot-header-content">
          <span class="${kindClass}">${column.label}</span>
          <span class="header-time">${column.time}</span>
        </div>
      </th>`;
  });

  return `<section class="page">
      <header class="page-header">
        <div>
          <div class="title">Jadwal Perkuliahan</div>
          <div class="subtitle">${escapeHtml(classPage.className)}</div>
          <div class="meta">Optimization: ${escapeHtml(context.optimizationName)}</div>
          <div class="meta">Optimization ID: ${escapeHtml(context.optimizationId)}</div>
        </div>
        <div class="meta-right">
          <span>Generated: ${escapeHtml(context.generatedAt)}</span>
          <span>aSc Timetables</span>
        </div>
      </header>

      <table class="timetable-table">
        <thead>
          <tr>
            <th class="day-header">Day</th>
            ${headerColumns.join('')}
          </tr>
        </thead>
        <tbody>
          ${dayRows.join('')}
        </tbody>
      </table>
    </section>`;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}

export function renderTimetablePdfHtml(input: RenderTimetablePdfInput): string {
  const generatedAt = formatDate(input.generatedAt);

  const pages = input.classes.map((classPage) =>
    renderClassPage(classPage, {
      generatedAt,
      optimizationName: input.optimizationName,
      optimizationId: input.optimizationId,
    }),
  );

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <style>
      @page {
        size: A4 landscape;
        margin: 8mm;
      }

      * {
        box-sizing: border-box;
      }

      html,
      body {
        margin: 0;
        padding: 0;
        font-family: Arial, Helvetica, sans-serif;
        color: #111827;
      }

      .page {
        width: 100%;
        page-break-after: always;
      }

      .page:last-child {
        page-break-after: auto;
      }

      .page-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 6mm;
      }

      .title {
        font-size: 19px;
        font-weight: 700;
        line-height: 1.1;
      }

      .subtitle {
        margin-top: 2px;
        font-size: 26px;
        font-weight: 700;
        line-height: 1.1;
      }

      .meta {
        margin-top: 2px;
        font-size: 11px;
        color: #4b5563;
      }

      .meta-right {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 3px;
        font-size: 11px;
        color: #4b5563;
      }

      .timetable-table {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
        border: 1.5px solid #1f2937;
      }

      .timetable-table th,
      .timetable-table td {
        border: 1px solid #6b7280;
      }

      .day-header,
      .day-cell {
        width: 4.5%;
      }

      .day-header {
        background: #f3f4f6;
      }

      .day-cell {
        text-align: center;
        font-size: 14px;
        font-weight: 700;
        letter-spacing: 0.02em;
      }

      .slot-header {
        background: #f9fafb;
      }

      .slot-header-content {
        min-height: 42px;
        padding: 2px 1px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        align-items: center;
      }

      .header-label {
        font-size: 14px;
        font-weight: 700;
        line-height: 1;
      }

      .break-label {
        font-size: 10px;
        font-weight: 700;
      }

      .header-time {
        font-size: 8px;
        line-height: 1;
        color: #4b5563;
      }

      .slot-cell {
        height: 64px;
        vertical-align: top;
      }

      .break-header,
      .break-cell {
        background: #e5e7eb;
      }

      .break-cell {
        text-align: center;
        font-size: 9px;
        font-weight: 700;
        color: #374151;
      }

      .empty-cell {
        background: #ffffff;
      }

      .card-cell {
        padding: 0;
      }

      .card-content {
        height: 64px;
        padding: 3px 4px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }

      .card-course-code {
        font-size: 8px;
        font-weight: 700;
        line-height: 1;
      }

      .card-course-name {
        font-size: 10px;
        font-weight: 700;
        line-height: 1.15;
        text-align: center;
        word-wrap: break-word;
        overflow-wrap: anywhere;
      }

      .card-meta {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        font-size: 8px;
        line-height: 1.1;
      }
    </style>
  </head>
  <body>
    ${pages.join('')}
  </body>
</html>`;
}
