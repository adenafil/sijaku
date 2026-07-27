import {
  buildContinuationBackground,
  getContinuationNameAlignment,
  getContinuationNameShiftPercent,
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
import type { DayKey } from './timetable-layout.helper';
import type {
  TimetablePdfClassPage,
  TimetablePdfEntry,
} from './timetable-pdf.renderer';

const SUMMARY_SLOT_WIDTH = '3.75mm';
const SUMMARY_CLASS_WIDTH = '25mm';
const SUMMARY_CLASS_ROW_HEIGHT_MM = 22;
const SUMMARY_PAGINATION_SAFETY_PX = 2;
const SUMMARY_DAY_LABELS: Record<DayKey, string> = {
  Monday: 'Monday',
  Tuesday: 'Tuesday',
  Wednesday: 'Wednesday',
  Thursday: 'Thursday',
  Friday: 'Friday',
  Saturday: 'Saturday',
};

function summaryCard(
  entry: TimetableCard,
  cardMode: 'color' | 'plain',
): string {
  const alignment = getContinuationNameAlignment(entry);
  const shift = getContinuationNameShiftPercent(entry);
  const background =
    cardMode === 'plain'
      ? 'background:#fff;'
      : entry.toneMode === 'single'
        ? `background:${entry.bgColor};`
        : `background:${buildContinuationBackground(entry)};`;
  const title = escapeHtml(
    (entry.courseNameDisplay || entry.courseName).trim(),
  );
  const code = escapeHtml(entry.courseCodeDisplay.trim());
  const room = escapeHtml(entry.roomCodeDisplay.trim());
  const lecturers = escapeHtml(entry.lecturerCodesDisplay.join('/').trim());

  return `<td colspan="${entry.span}" class="summary-card" style="${background}">
    <div class="summary-card-content">
      <span class="summary-card-code">${code}</span>
      <span class="summary-card-title" style="left:${shift.toFixed(2)}%;text-align:${alignment.textAlign};">${title}</span>
      <span class="summary-card-meta">${room}${room && lecturers ? ' · ' : ''}${lecturers}</span>
    </div>
  </td>`;
}

function summaryDayCells(
  day: DayKey,
  entries: TimetablePdfEntry[],
  cardMode: 'color' | 'plain',
  options: { renderBreakCell: boolean; breakRowSpan: number },
): string {
  const cards = mergeAdjacentCards(
    entries
      .filter((entry) => normalizeDay(entry.day) === day)
      .flatMap((entry) => {
        const segmented = toTimetableCards(entry);
        if (segmented.length > 0) return segmented;
        const fallback = toLegacyFallbackCard(entry);
        return fallback ? [fallback] : [];
      }),
  );
  const starts = new Map<number, TimetableCard>();
  const occupied = new Set<number>();
  cards.forEach((card) => {
    starts.set(card.startCol, card);
    for (
      let index = card.startCol;
      index < card.startCol + card.span;
      index++
    ) {
      occupied.add(index);
    }
  });

  const cells: string[] = [];
  let column = 0;
  while (column < TIME_COLUMNS.length) {
    const source = TIME_COLUMNS[column];
    if (source?.isBreak) {
      if (options.renderBreakCell) {
        cells.push(`<td rowspan="${options.breakRowSpan}" class="summary-break summary-break-merged">
          <div class="summary-break-content">
            <span class="summary-break-text">Istirahat</span>
          </div>
        </td>`);
      }
      column++;
      continue;
    }
    const card = starts.get(column);
    if (card) {
      cells.push(summaryCard(card, cardMode));
      column += card.span;
      continue;
    }
    if (!occupied.has(column)) cells.push('<td class="summary-empty"></td>');
    column++;
  }
  return cells.join('');
}

export interface TimetableSummaryLayoutMeasurements {
  printableHeight: number;
  headingHeight: number;
  tableHeaderHeight: number;
  footerHeight: number;
  rowHeights: number[];
}

export function paginateTimetableSummaryClasses(
  classes: TimetablePdfClassPage[],
  measurements: TimetableSummaryLayoutMeasurements,
): TimetablePdfClassPage[][] {
  if (classes.length === 0) return [];

  if (
    measurements.rowHeights.length !== classes.length ||
    measurements.rowHeights.some(
      (height) => !Number.isFinite(height) || height <= 0,
    )
  ) {
    throw new Error('Invalid summary timetable row measurements');
  }

  const measuredClasses = classes.map((classPage, index) => ({
    classPage,
    height: measurements.rowHeights[index]!,
  }));
  const measuredPages: (typeof measuredClasses)[] = [];
  let offset = 0;

  const availableHeight = (pageIndex: number, finalPage: boolean) =>
    measurements.printableHeight -
    measurements.tableHeaderHeight -
    (pageIndex === 0 ? measurements.headingHeight : 0) -
    (finalPage ? measurements.footerHeight : 0) -
    SUMMARY_PAGINATION_SAFETY_PX;

  while (offset < measuredClasses.length) {
    const pageIndex = measuredPages.length;
    const remainingHeight = measuredClasses
      .slice(offset)
      .reduce((sum, item) => sum + item.height, 0);

    if (remainingHeight <= availableHeight(pageIndex, true)) {
      measuredPages.push(measuredClasses.slice(offset));
      break;
    }

    const capacity = availableHeight(pageIndex, false);
    let usedHeight = 0;
    let pageSize = 0;
    while (
      offset + pageSize < measuredClasses.length &&
      usedHeight + measuredClasses[offset + pageSize]!.height <= capacity
    ) {
      usedHeight += measuredClasses[offset + pageSize]!.height;
      pageSize++;
    }

    const remainingCount = measuredClasses.length - offset;
    if (pageSize === remainingCount && remainingCount > 1) {
      pageSize--;
    }

    // A single oversized row must still advance pagination.
    if (pageSize === 0) pageSize = 1;
    measuredPages.push(measuredClasses.slice(offset, offset + pageSize));
    offset += pageSize;
  }

  const lastPage = measuredPages.at(-1);
  const previousPage = measuredPages.at(-2);
  if (lastPage?.length === 1 && previousPage && previousPage.length > 1) {
    const candidate = previousPage.at(-1)!;
    const rebalancedHeight =
      candidate.height + lastPage.reduce((sum, item) => sum + item.height, 0);
    if (
      rebalancedHeight <= availableHeight(measuredPages.length - 1, true)
    ) {
      previousPage.pop();
      lastPage.unshift(candidate);
    }
  }

  return measuredPages.map((page) => page.map((item) => item.classPage));
}

function summaryHeader(): string {
  return `<thead data-summary-table-header>
    <tr class="summary-day-row">
      <th rowspan="2" class="summary-class-header">Kelas</th>
      ${DAY_LAYOUT.map((day) => `<th colspan="${TIME_COLUMNS.length}" class="summary-day-header">${SUMMARY_DAY_LABELS[day.key]}</th>`).join('')}
    </tr>
    <tr class="summary-slot-row">
      ${DAY_LAYOUT.map(() =>
        TIME_COLUMNS.map((column) => {
          if (column.isBreak) {
            return '<th class="summary-slot-header summary-slot-break"><span class="summary-break-label">Istirahat</span></th>';
          }

          const [startTime = '', endTime = ''] = column.time
            .split('-')
            .map((part) => part.trim());
          return `<th class="summary-slot-header">
          <span class="summary-slot-number">${escapeHtml(column.label)}</span>
          <small class="summary-slot-times">
            <span>${escapeHtml(startTime)}</span>
            <span>${escapeHtml(endTime)}</span>
          </small>
        </th>`;
        }).join(''),
      ).join('')}
    </tr>
  </thead>`;
}

function summaryHeading(input: RenderTimetableSummaryPdfInput): string {
  return `<header class="summary-header" data-summary-heading>
    ${input.logoDataUri ? `<img src="${input.logoDataUri}" alt="Logo UISI" />` : '<span></span>'}
    <div>
      <h1>${escapeHtml(input.title)}</h1>
      <h2>Summary timetable of classes</h2>
      <p>${escapeHtml(input.subtitle)}</p>
    </div>
    <span></span>
  </header>`;
}

function summaryColgroup(): string {
  return `<colgroup><col style="width:${SUMMARY_CLASS_WIDTH};" />${DAY_LAYOUT.map(() =>
    TIME_COLUMNS.map(
      () => `<col style="width:${SUMMARY_SLOT_WIDTH};" />`,
    ).join(''),
  ).join('')}</colgroup>`;
}

function summaryRows(
  classes: TimetablePdfClassPage[],
  input: RenderTimetableSummaryPdfInput,
  mergeBreakCells: boolean,
): string {
  return classes
    .map(
      (classPage, classIndex) =>
        `<tr class="summary-class-row" data-summary-row="${classIndex}"><th class="summary-class-name">${escapeHtml(classPage.className)}</th>${DAY_LAYOUT.map((day) =>
          summaryDayCells(day.key, classPage.entries, input.cardMode, {
            renderBreakCell: !mergeBreakCells || classIndex === 0,
            breakRowSpan: mergeBreakCells ? classes.length : 1,
          }),
        ).join('')}</tr>`,
    )
    .join('');
}

function summaryFooter(input: RenderTimetableSummaryPdfInput): string {
  return `<footer class="summary-footer" data-summary-footer><span>Timetable generated:${escapeHtml(formatDate(input.generatedAt))}</span><span>ICT UISI</span></footer>`;
}

function renderSummaryPage(
  classes: TimetablePdfClassPage[],
  input: RenderTimetableSummaryPdfInput,
  pageIndex: number,
  pageCount: number,
): string {
  const firstPage = pageIndex === 0;
  const lastPage = pageIndex === pageCount - 1;
  return `<section class="summary-page${firstPage ? ' summary-page-first' : ''}">
    ${firstPage ? summaryHeading(input) : ''}
    <table class="summary-table">
      ${summaryColgroup()}
      ${summaryHeader()}
      <tbody>${summaryRows(classes, input, true)}</tbody>
    </table>
    ${lastPage ? summaryFooter(input) : ''}
  </section>`;
}

export interface RenderTimetableSummaryPdfInput {
  generatedAt: Date;
  title: string;
  subtitle: string;
  classes: TimetablePdfClassPage[];
  logoDataUri?: string | null;
  cardMode: 'color' | 'plain';
}

function summaryStyles(): string {
  return `
    @page { size: A3 landscape; margin: 6mm 4.5mm 4mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #000; }
    .summary-document { width: 100%; }
    .summary-page { page-break-after: always; width: 100%; }
    .summary-page:last-child { page-break-after: auto; }
    .summary-measure-page { width: 411mm; height: 287mm; overflow: visible; }
    .summary-header { display: grid; grid-template-columns: 100px 1fr 100px; align-items: start; padding-bottom: 1mm; text-align: center; }
    .summary-header img { width: 70px; max-height: 20mm; object-fit: contain; }
    .summary-header h1 { margin: 0; font-size: 25px; font-weight: 600; line-height: 1.05; }
    .summary-header h2 { margin: 1mm 0 0; font-size: 17px; font-weight: 500; line-height: 1.05; }
    .summary-header p { margin: 1mm 0 0; font-size: 10px; }
    .summary-table { width: 100%; border: 0; border-collapse: collapse; table-layout: fixed; }
    .summary-table th, .summary-table td { border: 1px solid #555; padding: 0; }
    .summary-table thead { display: table-header-group; }
    .summary-day-header { height: 8mm; font-size: 12px; font-weight: 500; }
    .summary-class-header { width: ${SUMMARY_CLASS_WIDTH}; font-size: 12px; vertical-align: middle; }
    .summary-slot-header { position: relative; height: 12mm; font-weight: 500; line-height: 1; vertical-align: top; }
    .summary-slot-number { display: block; padding-top: 0.7mm; font-size: 11.5px; line-height: 1; }
    .summary-slot-times { position: absolute; right: 0; bottom: 0.6mm; left: 0; display: flex; flex-direction: column; gap: 0.2mm; font-size: 3.5px; font-weight: 400; line-height: 1; white-space: nowrap; }
    .summary-slot-times span { display: block; }
    .summary-slot-break { background: #f0f0f0; color: #555; vertical-align: middle; }
    .summary-break-label { display: block; font-size: 4px; font-weight: 400; line-height: 1; white-space: nowrap; transform: scaleX(0.72); transform-origin: center; }
    .summary-class-row { height: ${SUMMARY_CLASS_ROW_HEIGHT_MM}mm; break-inside: avoid; page-break-inside: avoid; }
    .summary-class-name { padding: 0 2mm !important; background: #fafafa; font-size: 13px; font-weight: 500; text-align: left; white-space: nowrap; }
    .summary-card { position: relative; overflow: hidden; vertical-align: top; }
    .summary-card-content { min-height: ${SUMMARY_CLASS_ROW_HEIGHT_MM}mm; display: flex; flex-direction: column; justify-content: space-between; padding: 1.1mm 0.8mm; overflow: hidden; }
    .summary-card-code, .summary-card-meta { font-size: 5px; line-height: 1.05; overflow-wrap: anywhere; }
    .summary-card-code { text-align: left; }
    .summary-card-meta { text-align: right; }
    .summary-card-title { position: relative; display: block; margin: auto 0; width: 100%; font-size: 6.5px; font-weight: 600; line-height: 1.05; overflow-wrap: anywhere; }
    .summary-empty { background: #fff; }
    .summary-break { background: #f0f0f0; }
    .summary-break-merged { vertical-align: middle; border-top: 0 !important; border-bottom: 0 !important; }
    .summary-break-content { display: flex; width: 100%; align-items: center; justify-content: center; }
    .summary-break-text { font-size: 7px; line-height: 1; writing-mode: vertical-rl; text-orientation: mixed; transform: rotate(180deg); }
    .summary-footer { padding-top: 1mm; display: flex; justify-content: space-between; font-size: 8px; }
  `;
}

export function renderTimetableSummaryMeasurementHtml(
  input: RenderTimetableSummaryPdfInput,
): string {
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8" /><style>${summaryStyles()}</style></head><body><main class="summary-measure-document"><section class="summary-measure-page" data-summary-printable>${summaryHeading(input)}<table class="summary-table">${summaryColgroup()}${summaryHeader()}<tbody>${summaryRows(input.classes, input, false)}</tbody></table>${summaryFooter(input)}</section></main></body></html>`;
}

export function renderTimetableSummaryPdfHtml(
  input: RenderTimetableSummaryPdfInput,
  pages: TimetablePdfClassPage[][] = input.classes.length
    ? [input.classes]
    : [],
): string {
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8" /><style>${summaryStyles()}</style></head><body><main class="summary-document">${pages.map((classes, pageIndex) => renderSummaryPage(classes, input, pageIndex, pages.length)).join('')}</main></body></html>`;
}
