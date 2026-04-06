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
}

interface TimetableCard {
  startCol: number;
  span: number;
  continuationSegmentCount: number;
  continuationSegmentIndex: number;
  continuationStart: number;
  continuationEnd: number;
  toneMode: 'single' | 'dual';
  courseCode: string;
  courseCodeDisplay: string;
  classCodes: string[];
  classCodesDisplay: string;
  courseName: string;
  courseNameDisplay: string;
  roomCode: string;
  lecturerCodes: string[];
  roomCodeDisplay: string;
  lecturerCodesDisplay: string[];
  bgColor: string;
  bgAccentColor: string;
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
  Senin: 'Monday',
  Selasa: 'Tuesday',
  Rabu: 'Wednesday',
  Kamis: 'Thursday',
  Jumat: 'Friday',
  Sabtu: 'Saturday',
};

const RAW_COLUMNS = [
  { label: '1', time: '07:30 - 08:20', isBreak: false },
  { label: '2', time: '08:20 - 09:10', isBreak: false },
  { label: '3', time: '09:10 - 10:00', isBreak: false },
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

const A4_PAGE_WIDTH = '297mm';
// Keep the same visual style as web timetable, but scaled to fit printable
// A4 landscape content width (after page margins) so column 14 is not clipped.
const DAY_COLUMN_WIDTH = '26mm';
const SLOT_COLUMN_WIDTH = '14.6mm';
const TIMETABLE_MIN_WIDTH = '274.2mm';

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

// Harmonized high-saturation palette:
// intentionally more vivid, but still bright enough for black text readability.
const HARMONIZED_CARD_PALETTE = [
  '#F79A8A', // vivid coral
  '#F7AF7A', // vivid apricot
  '#F4C95D', // vivid yellow
  '#DCE55B', // citrus
  '#BEE45F', // lime
  '#8FDD6A', // fresh green
  '#66D584', // emerald mint
  '#57D3A2', // mint
  '#58D3BE', // aqua mint
  '#61CFD6', // cyan
  '#6AC8E7', // sky
  '#7DBBEE', // azure
  '#90AEEF', // cornflower
  '#A39FEE', // soft indigo
  '#B690EA', // violet
  '#CC86E7', // orchid
  '#DF86E1', // magenta
  '#EA90D5', // rose
  '#F09FC9', // pink
  '#F3AEBB', // blush
  '#F59F8E', // salmon
  '#F5B17E', // peach
  '#F1C56C', // amber
  '#E8D05F', // sunflower
  '#D6DF67', // yellow green
  '#BBDB72', // pistachio
  '#9FD67E', // light green
  '#7FD091', // sea green
  '#6ACCAD', // teal mint
  '#66C9C2', // bright teal
  '#6BC2D6', // cerulean
  '#78B7E3', // powder blue
  '#89ACE8', // blue
  '#9C9FE8', // lavender blue
  '#AF95E5', // lilac
  '#C08EE1', // soft purple
  '#D18EDB', // fuchsia soft
  '#E094D3', // rose purple
  '#EA9DC8', // pink rose
  '#EFB0B8', // warm pink
] as const;

function buildCardColor(seed: string): string {
  const hash = hashString(seed);
  return HARMONIZED_CARD_PALETTE[hash % HARMONIZED_CARD_PALETTE.length]!;
}

function buildCardAccentColor(seed: string): string {
  const hash = hashString(seed);
  const paletteSize = HARMONIZED_CARD_PALETTE.length;
  const baseIndex = hash % paletteSize;
  const minOffset = Math.max(7, Math.floor(paletteSize / 4));
  const variableOffset = hash % Math.max(6, Math.floor(paletteSize / 3));
  const offset = minOffset + variableOffset;
  return HARMONIZED_CARD_PALETTE[(baseIndex + offset) % paletteSize]!;
}

function buildTwoToneBackground(
  primaryColor: string,
  accentColor: string,
): string {
  // Move split further toward center so dual-tone is prominent.
  return `linear-gradient(135deg, ${primaryColor} 0 54%, ${accentColor} 54% 100%)`;
}

function buildCardToneMode(seed: string): 'single' | 'dual' {
  const hash = hashString(`${seed}|tone-mode`);
  // Mixed style: most cards dual-tone, some single-tone.
  return hash % 100 < 65 ? 'dual' : 'single';
}

function buildContinuationBackground(entry: TimetableCard): string {
  if (entry.continuationSegmentCount <= 1) {
    return buildTwoToneBackground(entry.bgColor, entry.bgAccentColor);
  }

  const split = 0.54;
  const start = entry.continuationStart;
  const end = entry.continuationEnd;

  if (end <= split) return entry.bgColor;
  if (start >= split) return entry.bgAccentColor;
  if (end <= start) {
    return buildTwoToneBackground(entry.bgColor, entry.bgAccentColor);
  }

  const localSplitPercent = ((split - start) / (end - start)) * 100;
  return `linear-gradient(135deg, ${entry.bgColor} 0 ${localSplitPercent}%, ${entry.bgAccentColor} ${localSplitPercent}% 100%)`;
}

function splitContiguousIndexes(
  indexes: number[],
): Array<{ start: number; end: number }> {
  if (indexes.length === 0) return [];

  const sorted = [...indexes].sort((left, right) => left - right);
  const segments: Array<{ start: number; end: number }> = [];
  let start = sorted[0]!;
  let end = sorted[0]!;

  for (let index = 1; index < sorted.length; index++) {
    const current = sorted[index]!;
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

function toTimetableCards(entry: TimetablePdfEntry): TimetableCard[] {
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
  const accentSeed = `${seed}|accent`;
  const courseNameFragments = splitCourseNameAcrossSegments(
    entry.courseName,
    segments.length,
  );
  const classCodesCombined = entry.classCodes.length
    ? entry.classCodes.join('/')
    : '';
  const bgColor = buildCardColor(seed);
  const bgAccentColor = buildCardAccentColor(accentSeed);
  const toneMode = buildCardToneMode(seed);
  const totalContinuationSpan = Math.max(1, occupiedNonBreakColumns.length);
  let accumulatedSpan = 0;

  return segments.map((segment, index) => {
    const span = segment.end - segment.start + 1;
    const continuationStart = accumulatedSpan / totalContinuationSpan;
    accumulatedSpan += span;
    const continuationEnd = accumulatedSpan / totalContinuationSpan;

    return {
      startCol: segment.start,
      span,
      continuationSegmentCount: segments.length,
      continuationSegmentIndex: index,
      continuationStart,
      continuationEnd,
      toneMode,
      courseCode: entry.courseCode,
      courseCodeDisplay: index === 0 ? entry.courseCode : '',
      classCodes: [...entry.classCodes],
      classCodesDisplay: index === segments.length - 1 ? classCodesCombined : '',
      courseName: entry.courseName,
      courseNameDisplay: courseNameFragments[index] || '',
      roomCode: entry.roomCode,
      lecturerCodes: entry.lecturerCodes,
      roomCodeDisplay: index === 0 ? entry.roomCode : '',
      lecturerCodesDisplay:
        index === segments.length - 1 ? [...entry.lecturerCodes] : [],
      bgColor,
      bgAccentColor,
    };
  });
}

function toSlotStartMap(timeColumns: TimetableColumn[]): Map<string, number> {
  const map = new Map<string, number>();
  timeColumns.forEach((column, index) => {
    const startTime = column.time.split('-')[0]?.trim();
    if (startTime) {
      map.set(startTime, index);
    }
  });
  return map;
}

function toLegacyFallbackCard(entry: TimetablePdfEntry): TimetableCard | null {
  const slotStartIndexMap = toSlotStartMap(TIME_COLUMNS);
  const startCol = slotStartIndexMap.get(entry.startTime);
  if (startCol === undefined) return null;

  const mappedEndIndex = slotStartIndexMap.get(entry.endTime);
  const durationMinutes = Math.max(
    50,
    timeToMinutes(entry.endTime) - timeToMinutes(entry.startTime),
  );
  const calculatedSpan = Math.max(1, Math.round(durationMinutes / 50));

  const rawSpan =
    mappedEndIndex !== undefined
      ? Math.max(1, mappedEndIndex - startCol)
      : calculatedSpan;
  const maxSpan = Math.max(1, TIME_COLUMNS.length - startCol);
  const span = Math.min(rawSpan, maxSpan);

  return {
    startCol,
    span,
    continuationSegmentCount: 1,
    continuationSegmentIndex: 0,
    continuationStart: 0,
    continuationEnd: 1,
    toneMode: buildCardToneMode(
      `${entry.courseCode}|${entry.courseName}|${entry.className}`,
    ),
    courseCode: entry.courseCode,
    courseCodeDisplay: entry.courseCode,
    classCodes: [...entry.classCodes],
    classCodesDisplay: entry.classCodes.length ? entry.classCodes.join('/') : '',
    courseName: entry.courseName,
    courseNameDisplay: entry.courseName,
    roomCode: entry.roomCode,
    lecturerCodes: entry.lecturerCodes,
    roomCodeDisplay: entry.roomCode,
    lecturerCodesDisplay: [...entry.lecturerCodes],
    bgColor: buildCardColor(
      `${entry.courseCode}|${entry.courseName}|${entry.className}`,
    ),
    bgAccentColor: buildCardAccentColor(
      `${entry.courseCode}|${entry.courseName}|${entry.className}|accent`,
    ),
  };
}

function splitCourseNameAcrossSegments(
  courseName: string,
  segmentCount: number,
): string[] {
  if (segmentCount <= 1) return [courseName];

  const words = courseName
    .split(/\s+/)
    .map((word) => word.trim())
    .filter(Boolean);

  if (words.length === 0) {
    return Array.from({ length: segmentCount }, () => '');
  }

  const fragments: string[] = [];
  let cursor = 0;

  for (let index = 0; index < segmentCount; index++) {
    const segmentsLeft = segmentCount - index;
    const wordsLeft = words.length - cursor;

    if (wordsLeft <= 0) {
      fragments.push('');
      continue;
    }

    const takeCount = Math.max(1, Math.ceil(wordsLeft / segmentsLeft));
    const nextCursor = Math.min(words.length, cursor + takeCount);
    fragments.push(words.slice(cursor, nextCursor).join(' '));
    cursor = nextCursor;
  }

  // Add continuation marker for segments that have visible text continuation.
  for (let index = 0; index < fragments.length; index++) {
    const current = fragments[index]?.trim() || '';
    if (!current) continue;

    const hasNextNonEmpty = fragments
      .slice(index + 1)
      .some((fragment) => (fragment?.trim() || '').length > 0);

    if (hasNextNonEmpty && !current.endsWith('-')) {
      fragments[index] = `${current}-`;
    } else {
      fragments[index] = current;
    }
  }

  return fragments;
}

function getMetaFontSizePx(entry: TimetableCard): number {
  if (entry.span <= 1) return 7;
  if (entry.span === 2) return 8;
  return 8;
}

function getContinuationNameShiftPercent(entry: TimetableCard): number {
  if (entry.continuationSegmentCount <= 1) return 0;

  const segmentRange = entry.continuationEnd - entry.continuationStart;
  if (segmentRange <= 0) return 0;

  // Shift text center toward the virtual full-card center (0.5),
  // so split segments feel visually connected across breaks.
  const targetLocalCenter = (0.5 - entry.continuationStart) / segmentRange;
  const rawShiftPercent = (targetLocalCenter - 0.5) * 100;
  const dampedShiftPercent = rawShiftPercent * 0.58;
  const maxShiftPercent = entry.span <= 1 ? 12 : 10;
  return Math.max(
    -maxShiftPercent,
    Math.min(maxShiftPercent, dampedShiftPercent),
  );
}

function getContinuationNameAlignment(entry: TimetableCard): {
  justifyContent: 'center' | 'flex-start' | 'flex-end';
  textAlign: 'center' | 'left' | 'right';
  paddingLeftPx: number;
  paddingRightPx: number;
} {
  const defaultPadding = entry.span <= 1 ? 4 : 6;

  if (entry.continuationSegmentCount <= 1) {
    return {
      justifyContent: 'center',
      textAlign: 'center',
      paddingLeftPx: defaultPadding,
      paddingRightPx: defaultPadding,
    };
  }

  const isFirstSegment = entry.continuationSegmentIndex === 0;
  const isLastSegment =
    entry.continuationSegmentIndex === entry.continuationSegmentCount - 1;

  // First continuation segment: nudge content to the right edge.
  if (isFirstSegment) {
    return {
      justifyContent: 'flex-end',
      textAlign: 'right',
      paddingLeftPx: Math.max(3, defaultPadding - 1),
      paddingRightPx: defaultPadding + 2,
    };
  }

  // Last continuation segment: nudge content to the left edge.
  if (isLastSegment) {
    return {
      justifyContent: 'flex-start',
      textAlign: 'left',
      paddingLeftPx: defaultPadding + 2,
      paddingRightPx: Math.max(3, defaultPadding - 1),
    };
  }

  return {
    justifyContent: 'center',
    textAlign: 'center',
    paddingLeftPx: defaultPadding,
    paddingRightPx: defaultPadding,
  };
}

function renderScheduleCell(
  entry: TimetableCard,
  cardMode: 'color' | 'plain',
): string {
  const isSingleBlock = entry.span <= 1;
  const roomCode = escapeHtml((entry.roomCodeDisplay || '').trim());
  const lecturers = escapeHtml(
    entry.lecturerCodesDisplay
      .join(' / ')
      .trim(),
  );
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
          <span class="card-teacher">${lecturers}</span>
        </div>
      </div>
    </td>`;
}

function hasSameCardIdentity(
  left: TimetableCard,
  right: TimetableCard,
): boolean {
  if (left.courseCode !== right.courseCode) return false;
  if (left.classCodes.length !== right.classCodes.length) return false;
  for (let index = 0; index < left.classCodes.length; index++) {
    if (left.classCodes[index] !== right.classCodes[index]) return false;
  }
  if (left.courseName !== right.courseName) return false;
  if (left.roomCode !== right.roomCode) return false;
  if (left.toneMode !== right.toneMode) return false;
  if (left.bgColor !== right.bgColor) return false;
  if (left.bgAccentColor !== right.bgAccentColor) return false;
  if (left.lecturerCodes.length !== right.lecturerCodes.length) return false;

  for (let index = 0; index < left.lecturerCodes.length; index++) {
    if (left.lecturerCodes[index] !== right.lecturerCodes[index]) return false;
  }

  return true;
}

function mergeAdjacentCards(cards: TimetableCard[]): TimetableCard[] {
  const sortedCards = [...cards].sort((left, right) => left.startCol - right.startCol);
  const mergedCards: TimetableCard[] = [];

  for (const card of sortedCards) {
    const previous = mergedCards[mergedCards.length - 1];
    const isAdjacent = previous
      ? previous.startCol + previous.span === card.startCol
      : false;

    if (previous && isAdjacent && hasSameCardIdentity(previous, card)) {
      previous.span += card.span;
      previous.continuationSegmentCount = 1;
      previous.continuationSegmentIndex = 0;
      previous.continuationStart = 0;
      previous.continuationEnd = 1;
      previous.courseNameDisplay = [
        previous.courseNameDisplay.replace(/-\s*$/, ''),
        card.courseNameDisplay,
      ]
        .filter(Boolean)
        .join(' ')
        .trim();
      previous.classCodesDisplay = [
        previous.classCodesDisplay.replace(/\/\s*$/, ''),
        card.classCodesDisplay,
      ]
        .filter(Boolean)
        .join('/')
        .replace(/\/{2,}/g, '/')
        .trim();
      if (!previous.roomCodeDisplay && card.roomCodeDisplay) {
        previous.roomCodeDisplay = card.roomCodeDisplay;
      }
      if (!previous.courseCodeDisplay && card.courseCodeDisplay) {
        previous.courseCodeDisplay = card.courseCodeDisplay;
      }
      if (
        previous.lecturerCodesDisplay.length === 0 &&
        card.lecturerCodesDisplay.length > 0
      ) {
        previous.lecturerCodesDisplay = [...card.lecturerCodesDisplay];
      }
      continue;
    }

    mergedCards.push({
      ...card,
      classCodes: [...card.classCodes],
      lecturerCodes: [...card.lecturerCodes],
      lecturerCodesDisplay: [...card.lecturerCodesDisplay],
      bgAccentColor: card.bgAccentColor,
    });
  }

  return mergedCards;
}

function renderDayRow(
  day: DayLayout,
  dayIndex: number,
  entries: TimetableCard[],
  cardMode: 'color' | 'plain',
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
      cells.push(renderScheduleCell(entry, cardMode));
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
              ${DAY_LAYOUT.map((day, index) => renderDayRow(day, index, dayRows[index] || [], context.cardMode)).join('')}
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

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function renderTimetablePdfHtml(input: RenderTimetablePdfInput): string {
  const generatedAt = formatDate(input.generatedAt);
  const title = input.title || 'Jadwal Perkuliahan TA 2025-2026 Genap';
  const subtitle = input.subtitle || 'UISI1';
  const cardMode = input.cardMode || 'color';

  const pages = input.classes.map((classPage) =>
    renderClassPage(classPage, {
      generatedAt,
      optimizationName: input.optimizationName,
      optimizationId: input.optimizationId,
      logoDataUri: input.logoDataUri,
      title,
      subtitle,
      cardMode,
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
