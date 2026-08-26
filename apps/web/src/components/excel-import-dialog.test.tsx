// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ExcelImportDialog } from './excel-import-dialog';

const defaultProps = {
  isOpen: true,
  onOpenChange: vi.fn(),
  title: 'Import Courses from Excel',
  description: 'Import course data from an Excel workbook.',
  requiredFields: [
    { name: 'Code', description: 'Course code', example: 'IF101' },
  ],
  sheetName: 'Courses',
  onImport: vi.fn(() => new Promise<never>(() => {})),
  onDownloadTemplate: vi.fn(),
};

describe('ExcelImportDialog download resources', () => {
  it('downloads the template through the existing callback', () => {
    const onDownloadTemplate = vi.fn();

    render(
      <ExcelImportDialog
        {...defaultProps}
        onDownloadTemplate={onDownloadTemplate}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Download Template' }));

    expect(onDownloadTemplate).toHaveBeenCalledOnce();
  });

  it('renders a static example download with the configured filename', () => {
    render(
      <ExcelImportDialog
        {...defaultProps}
        exampleDownload={{
          href: '/example/courses-export-2026-08-22.xlsx',
          filename: 'courses-import-example.xlsx',
          description: 'Review correctly formatted course data.',
        }}
      />,
    );

    const exampleLink = screen.getByRole('link', { name: 'Download Example' });

    expect(exampleLink.getAttribute('href')).toBe(
      '/example/courses-export-2026-08-22.xlsx',
    );
    expect(exampleLink.getAttribute('download')).toBe(
      'courses-import-example.xlsx',
    );
    expect(
      screen.getByText('Review correctly formatted course data.'),
    ).toBeTruthy();
  });

  it('omits the example resource when no example is configured', () => {
    render(<ExcelImportDialog {...defaultProps} />);

    expect(screen.queryByRole('link', { name: 'Download Example' })).toBeNull();
  });

  it('selects, imports, and removes an Excel file', () => {
    const onImport = vi.fn(() => new Promise<never>(() => {}));
    render(<ExcelImportDialog {...defaultProps} onImport={onImport} />);

    const input = screen.getByLabelText('Choose an Excel file');
    const importButton = screen.getByRole('button', { name: 'Import Data' });
    const file = new File(['course data'], 'courses.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    expect(importButton.hasAttribute('disabled')).toBe(true);

    fireEvent.change(input, { target: { files: [file] } });

    expect(screen.getByText('courses.xlsx')).toBeTruthy();
    expect(importButton.hasAttribute('disabled')).toBe(false);

    fireEvent.click(importButton);

    expect(onImport).toHaveBeenCalledWith(file, false);

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    expect(screen.queryByText('courses.xlsx')).toBeNull();
    expect(importButton.hasAttribute('disabled')).toBe(true);
  });

  it('passes the overwrite selection to the import callback', () => {
    const onImport = vi.fn(() => new Promise<never>(() => {}));
    render(<ExcelImportDialog {...defaultProps} onImport={onImport} />);

    const file = new File(['course data'], 'courses.XLSX');
    fireEvent.change(screen.getByLabelText('Choose an Excel file'), {
      target: { files: [file] },
    });
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Overwrite existing data' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Import Data' }));

    expect(onImport).toHaveBeenCalledWith(file, true);
  });

  it('shows an inline error for unsupported files', () => {
    render(<ExcelImportDialog {...defaultProps} />);

    fireEvent.change(screen.getByLabelText('Choose an Excel file'), {
      target: { files: [new File(['invalid'], 'courses.csv')] },
    });

    expect(screen.getByRole('alert').textContent).toContain('.xlsx or .xls');
    expect(
      screen
        .getByRole('button', { name: 'Import Data' })
        .hasAttribute('disabled'),
    ).toBe(true);
  });

  it('keeps the import action disabled while loading', () => {
    render(<ExcelImportDialog {...defaultProps} isLoading />);

    const file = new File(['course data'], 'courses.xlsx');
    fireEvent.change(screen.getByLabelText('Choose an Excel file'), {
      target: { files: [file] },
    });

    expect(
      screen
        .getByRole('button', { name: 'Importing…' })
        .hasAttribute('disabled'),
    ).toBe(true);
  });

  it('shows stats and row-level issues after a partial import', async () => {
    const onImport = vi.fn().mockResolvedValue({
      success: false,
      stats: {
        totalRows: 360,
        imported: 0,
        updated: 0,
        failed: 1,
        skipped: 359,
      },
      errors: [
        {
          row: 361,
          type: 'failed',
          message: 'Program Studi not found: Antropologi',
          data: { Prodi: 'Antropologi', Kelas: 'AG-1' },
        },
        {
          row: 2,
          type: 'skipped',
          message: 'Course already exists: AB13A103 - AK-1A',
        },
      ],
    });

    render(<ExcelImportDialog {...defaultProps} onImport={onImport} />);
    fireEvent.change(screen.getByLabelText('Choose an Excel file'), {
      target: { files: [new File(['course data'], 'courses.xlsx')] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Import Data' }));

    expect(
      await screen.findByText('Import completed with errors'),
    ).toBeTruthy();
    expect(screen.getByText('Excel row 361')).toBeTruthy();
    expect(
      screen.getByText('Program Studi not found: Antropologi'),
    ).toBeTruthy();
    expect(screen.getByText('Excel row 2')).toBeTruthy();
    expect(screen.getByText(/358 additional rows/)).toBeTruthy();

    fireEvent.click(screen.getByText('View row data'));
    expect(screen.getByText('Antropologi')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy();
  });

  it('shows a warning when rows are skipped without failures', async () => {
    const onImport = vi.fn().mockResolvedValue({
      success: true,
      stats: {
        totalRows: 2,
        imported: 0,
        updated: 0,
        failed: 0,
        skipped: 2,
      },
      errors: [
        {
          row: 2,
          type: 'skipped',
          message: 'Course already exists',
        },
        {
          row: 3,
          type: 'skipped',
          message: 'Course already exists',
        },
      ],
    });

    render(<ExcelImportDialog {...defaultProps} onImport={onImport} />);
    fireEvent.change(screen.getByLabelText('Choose an Excel file'), {
      target: { files: [new File(['course data'], 'courses.xlsx')] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Import Data' }));

    expect(
      await screen.findByText('Import completed with skipped rows'),
    ).toBeTruthy();
    expect(screen.queryByText('Import completed with errors')).toBeNull();
  });

  it('keeps the selected file available after a request error', async () => {
    const onImport = vi.fn().mockRejectedValue(new Error('Upload unavailable'));

    render(<ExcelImportDialog {...defaultProps} onImport={onImport} />);
    fireEvent.change(screen.getByLabelText('Choose an Excel file'), {
      target: { files: [new File(['course data'], 'courses.xlsx')] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Import Data' }));

    expect(await screen.findByText('Import request failed')).toBeTruthy();
    expect(screen.getByText('Upload unavailable')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Back to import' }));

    await waitFor(() => {
      expect(screen.getByText('courses.xlsx')).toBeTruthy();
    });
  });
});
