import {
  paginateTimetableSummaryClasses,
  renderTimetableSummaryMeasurementHtml,
  renderTimetableSummaryPdfHtml,
} from './timetable-summary-pdf.renderer';
import type { TimetablePdfClassPage } from './timetable-pdf.renderer';

function classPage(index: number): TimetablePdfClassPage {
  const className = `MG-${index}A`;
  return {
    className,
    entries: [
      {
        className,
        classCodes: [className],
        courseCode: 'MK101',
        courseName: 'Pengantar Bisnis',
        roomCode: 'R101',
        lecturerCodes: ['DSN01'],
        day: 'Monday',
        startTime: '07:30',
        endTime: '09:10',
      },
    ],
  };
}

describe('summary timetable PDF renderer', () => {
  it('renders an A3 class-by-day grid with compact schedule details', () => {
    const html = renderTimetableSummaryPdfHtml({
      generatedAt: new Date('2026-07-26T00:00:00Z'),
      title: 'Jadwal Kuliah T.A 2026/2027 GS',
      subtitle: 'UISI1',
      classes: [classPage(1)],
      cardMode: 'color',
    });

    expect(html).toContain('@page { size: A3 landscape;');
    expect(html).toContain('Summary timetable of classes');
    expect(html).toContain('Monday');
    expect(html).toContain('Saturday');
    expect(html).toContain('MG-1A');
    expect(html).toContain('Pengantar Bisnis');
    expect(html).toContain('R101 · DSN01');
    expect(html).toContain('<span>07:30</span>');
    expect(html).toContain('<span>08:20</span>');
    expect(html).not.toContain('rotate(-90deg)');
    expect(html).not.toContain('classCodesDisplay');
  });

  it('renders balanced page tables with one document heading', () => {
    const classes = Array.from({ length: 20 }, (_, index) =>
      classPage(index + 1),
    );
    const html = renderTimetableSummaryPdfHtml({
      generatedAt: new Date('2026-07-26T00:00:00Z'),
      title: 'Jadwal Kuliah',
      subtitle: 'UISI1',
      classes,
      cardMode: 'plain',
    }, [classes.slice(0, 9), classes.slice(9)]);

    expect(html.match(/<main class="summary-document">/g)).toHaveLength(1);
    expect(html.match(/<section class="summary-page/g)).toHaveLength(2);
    expect(html.match(/<table class="summary-table">/g)).toHaveLength(2);
    expect(html.match(/Summary timetable of classes/g)).toHaveLength(1);
    expect(
      html.match(/<th colspan="17" class="summary-day-header">Monday/g),
    ).toHaveLength(2);
    expect(html).toContain('page-break-inside: avoid;');
    expect(html).toContain('background:#fff;');
  });

  it('merges body break columns with centered vertical labels', () => {
    const html = renderTimetableSummaryPdfHtml({
      generatedAt: new Date('2026-07-26T00:00:00Z'),
      title: 'Jadwal Kuliah',
      subtitle: 'UISI1',
      classes: [classPage(1)],
      cardMode: 'color',
    });

    expect(html.match(/summary-break-label">Istirahat/g)).toHaveLength(18);
    expect(
      html.match(/rowspan="1" class="summary-break summary-break-merged"/g),
    ).toHaveLength(18);
    expect(html.match(/summary-break-text">Istirahat/g)).toHaveLength(18);
    expect(html).toContain('border-top: 0 !important;');
    expect(html).toContain('border-bottom: 0 !important;');
  });

  it('paginates from measured heights and reserves the final footer', () => {
    const classes = Array.from({ length: 5 }, (_, index) =>
      classPage(index + 1),
    );
    const pages = paginateTimetableSummaryClasses(classes, {
      printableHeight: 100,
      headingHeight: 20,
      tableHeaderHeight: 10,
      footerHeight: 10,
      rowHeights: [20, 20, 20, 20, 20],
    });

    expect(pages.map((page) => page.length)).toEqual([3, 2]);
  });

  it('starts a final page when only the footer would overflow', () => {
    const classes = [classPage(1), classPage(2)];
    const pages = paginateTimetableSummaryClasses(classes, {
      printableHeight: 100,
      headingHeight: 20,
      tableHeaderHeight: 10,
      footerHeight: 10,
      rowHeights: [30, 30],
    });

    expect(pages.map((page) => page.length)).toEqual([1, 1]);
  });

  it('uses actual row heights instead of fixed class capacities', () => {
    const classes = Array.from({ length: 5 }, (_, index) =>
      classPage(index + 1),
    );
    const pages = paginateTimetableSummaryClasses(classes, {
      printableHeight: 100,
      headingHeight: 20,
      tableHeaderHeight: 10,
      footerHeight: 10,
      rowHeights: [50, 10, 10, 10, 10],
    });

    expect(pages.map((page) => page.length)).toEqual([2, 3]);
  });

  it('rebalances a final singleton when two rows fit on the final page', () => {
    const classes = Array.from({ length: 8 }, (_, index) =>
      classPage(index + 1),
    );
    const pages = paginateTimetableSummaryClasses(classes, {
      printableHeight: 100,
      headingHeight: 20,
      tableHeaderHeight: 10,
      footerHeight: 10,
      rowHeights: Array.from({ length: 8 }, () => 20),
    });

    expect(pages.map((page) => page.length)).toEqual([3, 3, 2]);
  });

  it('renders measurement markers without merged break row heights', () => {
    const html = renderTimetableSummaryMeasurementHtml({
      generatedAt: new Date('2026-07-26T00:00:00Z'),
      title: 'Jadwal Kuliah',
      subtitle: 'UISI1',
      classes: [classPage(1), classPage(2)],
      cardMode: 'color',
    });

    expect(html).toContain('data-summary-printable');
    expect(html).toContain('data-summary-heading');
    expect(html).toContain('data-summary-table-header');
    expect(html).toContain('data-summary-footer');
    expect(html.match(/data-summary-row=/g)).toHaveLength(2);
    expect(html).toContain('width: 411mm; height: 287mm;');
    expect(html).not.toContain('summary-break-content" style="min-height:');
  });

  it('uses one consistent thin border throughout the summary grid', () => {
    const html = renderTimetableSummaryPdfHtml({
      generatedAt: new Date('2026-07-26T00:00:00Z'),
      title: 'Jadwal Kuliah',
      subtitle: 'UISI1',
      classes: [classPage(1)],
      cardMode: 'color',
    });

    expect(html).toContain('.summary-table { width: 100%; border: 0;');
    expect(html).toContain(
      '.summary-table th, .summary-table td { border: 1px solid #555;',
    );
    expect(html).not.toContain('border: 2px solid');
    expect(html).not.toContain('border-bottom: 2px');
  });

  it('keeps the document heading close to the timetable', () => {
    const html = renderTimetableSummaryPdfHtml({
      generatedAt: new Date('2026-07-26T00:00:00Z'),
      title: 'Jadwal Kuliah',
      subtitle: 'UISI1',
      classes: [classPage(1)],
      cardMode: 'color',
    });

    expect(html).toContain('padding-bottom: 1mm;');
    expect(html).not.toContain('min-height: 26mm;');
  });
});
