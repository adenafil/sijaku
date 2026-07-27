import {
  buildContinuationBackground,
  getContinuationNameAlignment,
  getContinuationNameShiftPercent,
  getMetaFontSizePx,
  mergeAdjacentCards,
  toLegacyFallbackCard,
  toTimetableCards,
} from './timetable-card.helper';
import type { TimetableCard } from './timetable-card.helper';
import { formatDate } from './timetable-format.helper';
import { escapeHtml } from './timetable-html.helper';
import {
  DAY_LAYOUT,
  normalizeDay,
  TIME_COLUMNS,
} from './timetable-layout.helper';
import type { DayKey, DayLayout } from './timetable-layout.helper';

export interface TimetablePdfEntry {
  className: string;
  classCodes: string[];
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
  logoDataUri?: string | null;
  title?: string;
  subtitle?: string;
  cardMode?: 'color' | 'plain';
  publicMode?: boolean;
  showLecturerCodes?: boolean;
}

const A4_PAGE_WIDTH = '297mm';
// Keep the same visual style as web timetable, but scaled to fit printable
// A4 landscape content width (after page margins) so column 14 is not clipped.
const DAY_COLUMN_WIDTH = '26mm';
const SLOT_COLUMN_WIDTH = '14.6mm';
const TIMETABLE_MIN_WIDTH = '274.2mm';

function renderScheduleCell(
  entry: TimetableCard,
  cardMode: 'color' | 'plain',
  showLecturerCodes: boolean,
): string {
  const isSingleBlock = entry.span <= 1;
  const roomCode = escapeHtml((entry.roomCodeDisplay || '').trim());
  const lecturers = showLecturerCodes
    ? escapeHtml(entry.lecturerCodesDisplay.join(' / ').trim())
    : '';
  const courseCode = escapeHtml((entry.courseCodeDisplay || '').trim());
  const classCodes = escapeHtml((entry.classCodesDisplay || '').trim());
  const courseNameRaw = (entry.courseNameDisplay || entry.courseName).trim();
  const courseName = escapeHtml(courseNameRaw);
  const nameFontPx = isSingleBlock ? 10 : 11;
  const nameShiftPercent = getContinuationNameShiftPercent(entry);
  const nameAlignment = getContinuationNameAlignment(entry);
  const hasNaturalBreakPoint = /[\s-]/.test(courseNameRaw);
  const effectiveNameShiftPercent =
    hasNaturalBreakPoint && nameAlignment.textAlign === 'center'
      ? nameShiftPercent
      : 0;
  const metaFontPx = getMetaFontSizePx(entry);
  const backgroundStyle =
    cardMode === 'plain'
      ? 'background-color: #ffffff;'
      : entry.toneMode === 'single'
        ? `background-color: ${entry.bgColor};`
        : `background: ${buildContinuationBackground(entry)};`;

  return `<td colspan="${entry.span}" class="schedule-cell card-cell" style="${backgroundStyle}">
      <div class="card-content">
        <div class="card-course-head" style="font-size:${isSingleBlock ? 7 : 8}px;">
          <span class="card-course-code">${courseCode}</span>
          <span class="card-class-codes">${classCodes}</span>
        </div>

        <div class="card-center" style="justify-content:${nameAlignment.justifyContent}; padding:0 ${nameAlignment.paddingRightPx}px 0 ${nameAlignment.paddingLeftPx}px;">
          <span class="card-course-name" style="font-size:${nameFontPx}px; left:${effectiveNameShiftPercent.toFixed(2)}%; text-align:${nameAlignment.textAlign};">${courseName}</span>
        </div>

        <div class="card-meta" style="font-size:${metaFontPx}px;">
          <span class="card-room">${roomCode}</span>
          ${showLecturerCodes ? `<span class="card-teacher">${lecturers}</span>` : ''}
        </div>
      </div>
    </td>`;
}

function renderDayRow(
  day: DayLayout,
  dayIndex: number,
  entries: TimetableCard[],
  cardMode: 'color' | 'plain',
  showLecturerCodes: boolean,
): string {
  const entryStarts = new Map<number, TimetableCard>();
  const occupied = new Set<number>();

  for (const entry of entries) {
    entryStarts.set(entry.startCol, entry);
    for (
      let index = entry.startCol;
      index < entry.startCol + entry.span;
      index++
    ) {
      occupied.add(index);
    }
  }

  const cells: string[] = [];
  let column = 0;

  while (column < TIME_COLUMNS.length) {
    const entry = entryStarts.get(column);
    const isBreakColumn = TIME_COLUMNS[column]?.isBreak;

    if (isBreakColumn) {
      if (dayIndex === 0) {
        cells.push(`<td rowSpan="${DAY_LAYOUT.length}" class="schedule-cell break-merged-cell">
            <div class="break-merged-content">
              <span class="break-merged-text">Istirahat</span>
            </div>
          </td>`);
      }
      column++;
      continue;
    }

    if (entry) {
      cells.push(renderScheduleCell(entry, cardMode, showLecturerCodes));
      column += entry.span;
      continue;
    }

    if (!occupied.has(column)) {
      cells.push('<td class="schedule-cell empty-cell"></td>');
      column++;
      continue;
    }

    column++;
  }

  return `<tr>
      <td class="day-cell">
        <div class="day-content">
          <span class="day-label">${day.label}</span>
        </div>
      </td>
      ${cells.join('')}
    </tr>`;
}

function renderClassPage(
  classPage: TimetablePdfClassPage,
  context: {
    generatedAt: string;
    optimizationName: string;
    optimizationId: string;
    logoDataUri?: string | null;
    title: string;
    subtitle: string;
    cardMode: 'color' | 'plain';
    showLecturerCodes: boolean;
  },
): string {
  const normalizedEntries = classPage.entries
    .map((entry) => ({ ...entry, normalizedDay: normalizeDay(entry.day) }))
    .filter((entry): entry is TimetablePdfEntry & { normalizedDay: DayKey } =>
      Boolean(entry.normalizedDay),
    );

  const dayRows = DAY_LAYOUT.map((day) => {
    return mergeAdjacentCards(
      normalizedEntries
        .filter((entry) => entry.normalizedDay === day.key)
        .flatMap((entry) => {
          const segmented = toTimetableCards(entry);
          if (segmented.length > 0) return segmented;

          const fallback = toLegacyFallbackCard(entry);
          return fallback ? [fallback] : [];
        }),
    );
  });

  const headerColumns = TIME_COLUMNS.map((column) => {
    return `<th class="slot-header">
        <div class="slot-header-content">
          <span class="slot-header-label ${column.isBreak ? 'slot-break-label' : ''}">${escapeHtml(column.label)}</span>
          <span class="slot-header-time">${escapeHtml(column.time)}</span>
        </div>
      </th>`;
  });

  const logoHtml = context.logoDataUri
    ? `<img src="${context.logoDataUri}" alt="Logo UISI" class="header-logo" />`
    : '';

  return `<section class="page">
      <div class="page-inner">
        <div class="page-header-grid">
          <div class="header-left">${logoHtml}</div>

          <div class="header-center">
            <h1 class="main-title">${escapeHtml(context.title)}</h1>
            <h2 class="class-title">${escapeHtml(classPage.className)}</h2>
          </div>

          <div class="header-right" aria-hidden="true"></div>
        </div>

        <div class="table-wrapper">
          <table class="timetable-table">
            <colgroup>
              <col style="width:${DAY_COLUMN_WIDTH};" />
              ${TIME_COLUMNS.map(() => `<col style="width:${SLOT_COLUMN_WIDTH};" />`).join('')}
            </colgroup>

            <thead>
              <tr>
                <th class="day-header-empty"></th>
                ${headerColumns.join('')}
              </tr>
            </thead>

            <tbody>
              ${DAY_LAYOUT.map((day, index) => renderDayRow(day, index, dayRows[index] || [], context.cardMode, context.showLecturerCodes)).join('')}
            </tbody>
          </table>
        </div>

        <div class="footer-line">
          <span>Timetable generated:${escapeHtml(context.generatedAt)}</span>
          <span>ICT UISI</span>
        </div>
      </div>
    </section>`;
}

/**
 * Renders class timetable pages as standalone print-ready HTML for PDF export.
 */
export function renderTimetablePdfHtml(input: RenderTimetablePdfInput): string {
  const generatedAt = formatDate(input.generatedAt);
  const title = input.title ?? '';
  const subtitle = input.subtitle ?? 'UISI1';
  const cardMode = input.cardMode ?? 'color';
  const publicMode = input.publicMode ?? false;
  const showLecturerCodes = input.showLecturerCodes ?? !publicMode;

  const pages = input.classes.map((classPage) =>
    renderClassPage(classPage, {
      generatedAt,
      optimizationName: input.optimizationName,
      optimizationId: input.optimizationId,
      logoDataUri: input.logoDataUri,
      title,
      subtitle,
      cardMode,
      showLecturerCodes,
    }),
  );

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <style>
      @page {
        size: A4 landscape;
        margin: 6mm 4.5mm 3.5mm 4.5mm;
      }

      * {
        box-sizing: border-box;
      }

      html,
      body {
        margin: 0;
        padding: 0;
        font-family: Arial, Helvetica, sans-serif;
        color: #000;
      }

      .page {
        page-break-after: always;
      }

      .page:last-child {
        page-break-after: auto;
      }

      .page-inner {
        width: 100%;
        max-width: ${A4_PAGE_WIDTH};
        margin: 0 auto;
        min-height: calc(210mm - 9.5mm);
        display: flex;
        flex-direction: column;
      }

      .page-header-grid {
        margin-bottom: 0.4mm;
        display: grid;
        grid-template-columns: 140px 1fr 140px;
        align-items: start;
      }

      .header-left,
      .header-right {
        height: 58px;
      }

      .header-logo {
        height: 52px;
        width: auto;
        object-fit: contain;
      }

      .header-center {
        text-align: center;
      }

      .main-title {
        margin: 0;
        font-size: 22px;
        font-weight: 600;
        line-height: 1;
      }

      .class-title {
        margin: 0;
        font-size: 30px;
        font-weight: 500;
        line-height: 1;
      }

      .campus-label {
        margin: 0;
        font-size: 12px;
        font-weight: 400;
        line-height: 1;
      }

      .table-wrapper {
        width: 100%;
        overflow: hidden;
        border: 2px solid #000;
      }

      .timetable-table {
        width: 100%;
        min-width: ${TIMETABLE_MIN_WIDTH};
        border-collapse: collapse;
        table-layout: fixed;
      }

      .timetable-table th,
      .timetable-table td {
        border: 1px solid #646464;
      }

      /* Use wrapper border as the outer-left edge to avoid visual double line. */
      .timetable-table th:first-child,
      .timetable-table td:first-child {
        border-left: 0;
      }

      /* Use wrapper border as the outer-top edge. */
      .timetable-table thead tr:first-child th {
        border-top: 0;
      }

      /* Use wrapper border as the outer-right edge. */
      .timetable-table th:last-child,
      .timetable-table td:last-child {
        border-right: 0;
      }

      /* Use wrapper border as the outer-bottom edge. */
      .timetable-table tbody tr:last-child td {
        border-bottom: 0;
      }

      .day-header-empty {
        width: ${DAY_COLUMN_WIDTH};
      }

      .slot-header {
        padding: 0;
        text-align: center;
        vertical-align: top;
      }

      .slot-header-content {
        position: relative;
        display: flex;
        height: 66px;
        width: 100%;
        align-items: center;
        justify-content: center;
      }

      .slot-header-label {
        font-size: 24px;
        font-weight: 400;
        line-height: 1;
      }

      .slot-break-label {
        font-size: 14px;
        line-height: 1.2;
      }

      .slot-header-time {
        position: absolute;
        bottom: 2px;
        left: 50%;
        transform: translateX(-50%);
        white-space: nowrap;
        font-size: 9px;
        font-weight: 400;
        line-height: 1.2;
      }

      .day-cell {
        padding: 0;
        width: ${DAY_COLUMN_WIDTH};
        text-align: center;
        vertical-align: middle;
      }

      .day-content {
        display: flex;
        min-height: 95px;
        align-items: center;
        justify-content: center;
      }

      .day-label {
        font-size: 43px;
        font-weight: 400;
        line-height: 1;
      }

      .schedule-cell {
        padding: 0;
        vertical-align: top;
      }

      .break-merged-cell {
        vertical-align: middle;
        border-top: 0;
        border-bottom: 0;
      }

      .break-merged-content {
        display: flex;
        min-height: 540px;
        align-items: center;
        justify-content: center;
      }

      .break-merged-text {
        font-size: 42px;
        font-weight: 400;
        line-height: 1;
        writing-mode: vertical-rl;
        text-orientation: mixed;
        transform: rotate(180deg);
      }

      .empty-cell {
        min-height: 95px;
        height: 95px;
      }

      .card-cell {
        overflow: visible;
      }

      .card-content {
        display: flex;
        min-height: 95px;
        flex-direction: column;
        justify-content: space-between;
        padding: 4px 6px;
      }

      .card-course-head {
        display: flex;
        width: 100%;
        align-items: flex-start;
        justify-content: space-between;
        gap: 4px;
      }

      .card-course-code,
      .card-class-codes {
        overflow-wrap: anywhere;
        word-break: break-word;
        line-height: 1.1;
      }

      .card-course-code {
        text-align: left;
      }

      .card-class-codes {
        text-align: right;
      }

      .card-center {
        display: flex;
        flex: 1;
        align-items: center;
        justify-content: center;
        padding: 0 6px;
      }

      .card-course-name {
        position: relative;
        display: block;
        width: 100%;
        max-width: 100%;
        text-align: center;
        font-weight: 600;
        overflow-wrap: break-word;
        word-break: normal;
        hyphens: none;
        white-space: normal;
        line-height: 1.1;
      }

      .card-meta {
        display: flex;
        width: 100%;
        align-items: flex-end;
        justify-content: space-between;
        gap: 4px;
      }

      .card-room,
      .card-teacher {
        min-width: 0;
        overflow-wrap: anywhere;
        word-break: break-word;
      }

      .card-room {
        text-align: left;
      }

      .card-teacher {
        text-align: right;
      }

      .footer-line {
        margin-top: auto;
        padding-top: 0.4mm;
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 12px;
      }
    </style>
  </head>
  <body>
    ${pages.join('')}
  </body>
</html>`;
}
