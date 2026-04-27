import type { TimetablePdfEntry } from './timetable-pdf.renderer';
import {
  splitContiguousIndexes,
  TIME_COLUMNS,
  timeToMinutes,
  toSlotStartMap,
} from './timetable-layout.helper';

export interface TimetableCard {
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

// Harmonized high-saturation palette:
// intentionally more vivid, but still bright enough for black text readability.
const HARMONIZED_CARD_PALETTE = [
  '#F79A8A',
  '#F7AF7A',
  '#F4C95D',
  '#DCE55B',
  '#BEE45F',
  '#8FDD6A',
  '#66D584',
  '#57D3A2',
  '#58D3BE',
  '#61CFD6',
  '#6AC8E7',
  '#7DBBEE',
  '#90AEEF',
  '#A39FEE',
  '#B690EA',
  '#CC86E7',
  '#DF86E1',
  '#EA90D5',
  '#F09FC9',
  '#F3AEBB',
  '#F59F8E',
  '#F5B17E',
  '#F1C56C',
  '#E8D05F',
  '#D6DF67',
  '#BBDB72',
  '#9FD67E',
  '#7FD091',
  '#6ACCAD',
  '#66C9C2',
  '#6BC2D6',
  '#78B7E3',
  '#89ACE8',
  '#9C9FE8',
  '#AF95E5',
  '#C08EE1',
  '#D18EDB',
  '#E094D3',
  '#EA9DC8',
  '#EFB0B8',
] as const;

function hashString(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index++) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function buildCardColor(seed: string): string {
  const hash = hashString(seed);
  return HARMONIZED_CARD_PALETTE[hash % HARMONIZED_CARD_PALETTE.length]!;
}

export function buildCardAccentColor(seed: string): string {
  const hash = hashString(seed);
  const paletteSize = HARMONIZED_CARD_PALETTE.length;
  const baseIndex = hash % paletteSize;
  const minOffset = Math.max(7, Math.floor(paletteSize / 4));
  const variableOffset = hash % Math.max(6, Math.floor(paletteSize / 3));
  const offset = minOffset + variableOffset;
  return HARMONIZED_CARD_PALETTE[(baseIndex + offset) % paletteSize]!;
}

function buildTwoToneBackground(primaryColor: string, accentColor: string): string {
  return `linear-gradient(135deg, ${primaryColor} 0 54%, ${accentColor} 54% 100%)`;
}

function buildCardToneMode(seed: string): 'single' | 'dual' {
  const hash = hashString(`${seed}|tone-mode`);
  return hash % 100 < 65 ? 'dual' : 'single';
}

export function buildContinuationBackground(entry: TimetableCard): string {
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

/**
 * Converts a scheduled entry into one or more visual cards, splitting around
 * break columns while preserving a shared color identity.
 */
export function toTimetableCards(entry: TimetablePdfEntry): TimetableCard[] {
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

export function toLegacyFallbackCard(entry: TimetablePdfEntry): TimetableCard | null {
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
  const seed = `${entry.courseCode}|${entry.courseName}|${entry.className}`;

  return {
    startCol,
    span,
    continuationSegmentCount: 1,
    continuationSegmentIndex: 0,
    continuationStart: 0,
    continuationEnd: 1,
    toneMode: buildCardToneMode(seed),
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
    bgColor: buildCardColor(seed),
    bgAccentColor: buildCardAccentColor(`${seed}|accent`),
  };
}

/**
 * Splits a course title across continuation cards and marks non-final visible
 * fragments with a stable continuation suffix.
 */
export function splitCourseNameAcrossSegments(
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

  for (let index = 0; index < fragments.length; index++) {
    const current = fragments[index]?.trim() || '';
    if (!current) continue;

    const hasNextNonEmpty = fragments
      .slice(index + 1)
      .some((fragment) => (fragment?.trim() || '').length > 0);

    fragments[index] =
      hasNextNonEmpty && !current.endsWith('-') ? `${current}-` : current;
  }

  return fragments;
}

export function getMetaFontSizePx(entry: TimetableCard): number {
  if (entry.span <= 1) return 7;
  if (entry.span === 2) return 8;
  return 8;
}

export function getContinuationNameShiftPercent(entry: TimetableCard): number {
  if (entry.continuationSegmentCount <= 1) return 0;

  const segmentRange = entry.continuationEnd - entry.continuationStart;
  if (segmentRange <= 0) return 0;

  const targetLocalCenter = (0.5 - entry.continuationStart) / segmentRange;
  const rawShiftPercent = (targetLocalCenter - 0.5) * 100;
  const dampedShiftPercent = rawShiftPercent * 0.58;
  const maxShiftPercent = entry.span <= 1 ? 12 : 10;
  return Math.max(
    -maxShiftPercent,
    Math.min(maxShiftPercent, dampedShiftPercent),
  );
}

export function getContinuationNameAlignment(entry: TimetableCard): {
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

  if (isFirstSegment) {
    return {
      justifyContent: 'flex-end',
      textAlign: 'right',
      paddingLeftPx: Math.max(3, defaultPadding - 1),
      paddingRightPx: defaultPadding + 2,
    };
  }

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

function hasSameCardIdentity(left: TimetableCard, right: TimetableCard): boolean {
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

/**
 * Collapses same-identity cards that became adjacent after break-aware
 * segmentation, restoring a single cell when no break separates them.
 */
export function mergeAdjacentCards(cards: TimetableCard[]): TimetableCard[] {
  const sortedCards = [...cards].sort(
    (left, right) => left.startCol - right.startCol,
  );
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
