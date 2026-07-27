// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  OptimizationDownloadMenuItems,
  type TimetablePdfDownloadState,
} from '@/components/optimization/optimization-download-menu-items';
import { OptimizationStatus } from '@/integrations/api/optimization/optimization.types';

afterEach(() => {
  cleanup();
});

function renderMenu({
  status = OptimizationStatus.COMPLETED,
  downloadState = null,
  onDownload = vi.fn(),
}: {
  status?: OptimizationStatus;
  downloadState?: TimetablePdfDownloadState;
  onDownload?: ReturnType<typeof vi.fn>;
}) {
  return render(
    <DropdownMenu open>
      <DropdownMenuTrigger asChild>
        <button type="button">Open actions</button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <OptimizationDownloadMenuItems
          item={{ id: 'opt-1', status }}
          downloadState={downloadState}
          onDownload={onDownload}
        />
      </DropdownMenuContent>
    </DropdownMenu>,
  );
}

describe('OptimizationDownloadMenuItems', () => {
  it('keeps selected download item visible and shows loading only for that option', () => {
    const onDownload = vi.fn();
    const { rerender } = renderMenu({ onDownload });

    fireEvent.click(
      screen.getByRole('menuitem', {
        name: 'Download Timetable PDF (Color)',
      }),
    );

    expect(onDownload).toHaveBeenCalledWith('color', 'class');

    rerender(
      <DropdownMenu open>
        <DropdownMenuTrigger asChild>
          <button type="button">Open actions</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <OptimizationDownloadMenuItems
            item={{ id: 'opt-1', status: OptimizationStatus.COMPLETED }}
            downloadState={{
              optimizationId: 'opt-1',
              variant: 'color',
              basis: 'class',
            }}
            onDownload={onDownload}
          />
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    expect(
      screen.getByRole('menuitem', {
        name: 'Downloading Timetable PDF...',
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('menuitem', {
        name: 'Download Timetable PDF (White)',
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('menuitem', {
        name: 'Download Timetable PDF by Lecturer (Color)',
      }),
    ).toBeTruthy();
    expect(screen.queryByText('Downloading PDF by Lecturer...')).toBeNull();
  });

  it('resets loading state after failed download without showing spinner on other options', () => {
    const onDownload = vi.fn();
    const { rerender } = renderMenu({
      onDownload,
      downloadState: {
        optimizationId: 'opt-1',
        variant: 'color',
        basis: 'lecturer',
      },
    });

    expect(
      screen.getByRole('menuitem', {
        name: 'Downloading PDF by Lecturer...',
      }),
    ).toBeTruthy();
    expect(screen.queryByText('Downloading Timetable PDF...')).toBeNull();

    rerender(
      <DropdownMenu open>
        <DropdownMenuTrigger asChild>
          <button type="button">Open actions</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <OptimizationDownloadMenuItems
            item={{ id: 'opt-1', status: OptimizationStatus.COMPLETED }}
            downloadState={null}
            onDownload={onDownload}
          />
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    expect(
      screen.getByRole('menuitem', {
        name: 'Download Timetable PDF by Lecturer (Color)',
      }),
    ).toBeTruthy();
    expect(screen.queryByText('Downloading PDF by Lecturer...')).toBeNull();
  });

  it('downloads the class summary with an independent loading state', () => {
    const onDownload = vi.fn();
    const { rerender } = renderMenu({ onDownload });

    fireEvent.click(
      screen.getByRole('menuitem', {
        name: 'Download Summary Timetable (Color)',
      }),
    );
    expect(onDownload).toHaveBeenCalledWith('color', 'summary');

    rerender(
      <DropdownMenu open>
        <DropdownMenuTrigger asChild>
          <button type="button">Open actions</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <OptimizationDownloadMenuItems
            item={{ id: 'opt-1', status: OptimizationStatus.COMPLETED }}
            downloadState={{
              optimizationId: 'opt-1',
              variant: 'color',
              basis: 'summary',
            }}
            onDownload={onDownload}
          />
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    expect(
      screen.getByRole('menuitem', {
        name: 'Downloading Summary Timetable...',
      }),
    ).toBeTruthy();
    expect(screen.queryByText('Downloading Timetable PDF...')).toBeNull();
  });
});
