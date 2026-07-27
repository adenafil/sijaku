'use client';

import { Download, Loader2, TableProperties, Users } from 'lucide-react';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { OptimizationStatus } from '@/integrations/api/optimization/optimization.types';

export type TimetablePdfDownloadState = {
  optimizationId: string;
  variant: 'color' | 'plain';
  basis: 'class' | 'lecturer' | 'summary';
} | null;

interface OptimizationDownloadMenuItemsProps {
  item: {
    id: string;
    status: OptimizationStatus;
  };
  downloadState: TimetablePdfDownloadState;
  onDownload: (
    variant: 'color' | 'plain',
    basis: 'class' | 'lecturer' | 'summary',
  ) => void | Promise<void>;
}

const DOWNLOAD_OPTIONS = [
  {
    variant: 'color' as const,
    basis: 'class' as const,
    idleLabel: 'Download Timetable PDF (Color)',
    loadingLabel: 'Downloading Timetable PDF...',
    Icon: Download,
  },
  {
    variant: 'plain' as const,
    basis: 'class' as const,
    idleLabel: 'Download Timetable PDF (White)',
    loadingLabel: 'Downloading Timetable PDF...',
    Icon: Download,
  },
  {
    variant: 'color' as const,
    basis: 'lecturer' as const,
    idleLabel: 'Download Timetable PDF by Lecturer (Color)',
    loadingLabel: 'Downloading PDF by Lecturer...',
    Icon: Users,
  },
  {
    variant: 'plain' as const,
    basis: 'lecturer' as const,
    idleLabel: 'Download Timetable PDF by Lecturer (White)',
    loadingLabel: 'Downloading PDF by Lecturer...',
    Icon: Users,
  },
  {
    variant: 'color' as const,
    basis: 'summary' as const,
    idleLabel: 'Download Summary Timetable (Color)',
    loadingLabel: 'Downloading Summary Timetable...',
    Icon: TableProperties,
  },
  {
    variant: 'plain' as const,
    basis: 'summary' as const,
    idleLabel: 'Download Summary Timetable (White)',
    loadingLabel: 'Downloading Summary Timetable...',
    Icon: TableProperties,
  },
];

export function OptimizationDownloadMenuItems({
  item,
  downloadState,
  onDownload,
}: OptimizationDownloadMenuItemsProps) {
  const isCompleted = item.status === OptimizationStatus.COMPLETED;
  const isRowDownloading = downloadState?.optimizationId === item.id;

  return (
    <>
      {DOWNLOAD_OPTIONS.map(
        ({ variant, basis, idleLabel, loadingLabel, Icon }) => {
          const isSelectedDownload =
            downloadState?.optimizationId === item.id &&
            downloadState.variant === variant &&
            downloadState.basis === basis;

          return (
            <DropdownMenuItem
              key={`${basis}-${variant}`}
              disabled={!isCompleted || isRowDownloading}
              onSelect={(event) => {
                event.preventDefault();
                if (!isCompleted || isRowDownloading) return;
                void onDownload(variant, basis);
              }}
            >
              {isSelectedDownload ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <Icon className="mr-2 size-4" />
              )}
              {isSelectedDownload ? loadingLabel : idleLabel}
            </DropdownMenuItem>
          );
        },
      )}
    </>
  );
}
