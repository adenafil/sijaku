// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react';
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
  onImport: vi.fn(),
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
    const onImport = vi.fn();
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
    const onImport = vi.fn();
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
});
