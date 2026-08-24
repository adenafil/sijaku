'use client';

import { useState, useEffect, useRef } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Sparkles } from 'lucide-react';
import { DashboardHeader } from '@/components/dashboard-header';
import { VersionEmptyState } from '@/components/version-empty-state';
import { toast } from 'sonner';
import {
  AlgorithmType,
  type OptimizationPreset,
  OptimizationStatus,
} from '@/integrations/api/optimization/optimization.types';
import {
  useOptimizationsWS,
  useOptimizationWS,
  useOptimizationProgressWS,
  useRunOptimizationWS,
  useDeleteOptimizationWS,
  useOptimizationWebSocket,
} from '@/integrations/api/optimization/optimization-websocket.hooks';
import { useExportOptimizationTimetablePdf } from '@/integrations/api/optimization/optimization.hooks';
import {
  useGeneralSettings,
  useUpdateOptimizationPreferences,
} from '@/integrations/api/settings';
import type { UpdateOptimizationPreferencesDto } from '@/integrations/api/settings';
import { ActiveOptimizationCard } from '@/components/optimization/active-optimization-card';
import type { TimetablePdfDownloadState } from '@/components/optimization/optimization-download-menu-items';
import { OptimizationDeleteDialog } from '@/components/optimization/optimization-delete-dialog';
import { OptimizationListSection } from '@/components/optimization/optimization-list-section';
import { OptimizationStartSheet } from '@/components/optimization/optimization-start-sheet';
import { TimetableShareDialog } from '@/components/optimization/timetable-share-dialog';
import type { OptimizationListItem } from '@/components/optimization/optimization-page.types';
import {
  isOptimizationTerminal,
  selectReplacementActiveOptimization,
  transformToOptimizationListItems,
} from '@/components/optimization/use-optimization-page-state';
import { downloadBase64File } from '@/lib/download-file';
import { logger } from '@/lib/logger';
import { getActiveSemesterLabel } from '@/lib/academic-version';
import { humanizeOptimizationSettingsErrorMessage } from '@/components/optimization/optimization-settings-error';

export default function OptimizationPage() {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [itemToRename, setItemToRename] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [newName, setNewName] = useState('');
  const [activeOptimizationId, setActiveOptimizationId] = useState<
    string | null
  >(null);
  const [isStartingOptimization, setIsStartingOptimization] = useState(false);
  const [startRequestNonce, setStartRequestNonce] = useState(0);
  const [downloadingTimetablePdf, setDownloadingTimetablePdf] =
    useState<TimetablePdfDownloadState>(null);
  const [shareTarget, setShareTarget] = useState<OptimizationListItem | null>(
    null,
  );
  const navigate = useNavigate();
  const { data: generalSettings } = useGeneralSettings();
  const updateOptimizationPreferencesMutation =
    useUpdateOptimizationPreferences();

  // Pagination state
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Track which optimization IDs have already shown completion toast
  const shownToastsRef = useRef<Set<string>>(new Set());
  const terminalOptimizationIdsRef = useRef<Set<string>>(new Set());

  // WebSocket hooks for real-time updates
  const { data: paginatedOptimizations, isLoading: isLoadingOptimizations } =
    useOptimizationsWS({ page, pageSize });
  const { runOptimization, cancelOptimization } = useRunOptimizationWS();
  const deleteOptimizationMutation = useDeleteOptimizationWS();
  const exportTimetablePdfMutation = useExportOptimizationTimetablePdf();

  // Initialize WebSocket connection
  useOptimizationWebSocket();

  const { data: activeOptimizationData } = useOptimizationWS(
    activeOptimizationId || '',
  );
  const { data: progressData } = useOptimizationProgressWS(
    activeOptimizationId || '',
    !!activeOptimizationId,
  );

  // Auto-detect active optimization from the list
  useEffect(() => {
    const optimizations = paginatedOptimizations?.data;
    if (!optimizations || optimizations.length === 0) return;

    const runningOptimization = selectReplacementActiveOptimization(
      optimizations,
      activeOptimizationId,
      terminalOptimizationIdsRef.current,
    );

    if (runningOptimization) {
      logger.debug(
        '[Optimization] Auto-detected active optimization:',
        runningOptimization.id,
      );

      setActiveOptimizationId(runningOptimization.id);
    }
  }, [paginatedOptimizations, activeOptimizationId]);

  // Stop polling when optimization reaches terminal state
  useEffect(() => {
    const activeOptimizationStatus =
      activeOptimizationData?.status ?? progressData?.status;

    if (
      !activeOptimizationId ||
      !activeOptimizationStatus ||
      !isOptimizationTerminal(activeOptimizationStatus)
    ) {
      return;
    }

    terminalOptimizationIdsRef.current.add(activeOptimizationId);

    logger.debug(
      `[Optimization] Terminal status detected: ${activeOptimizationStatus}, clearing active ID`,
    );
    setActiveOptimizationId((currentId) =>
      currentId === activeOptimizationId ? null : currentId,
    );

    // Only show toast if we haven't shown it for this optimization ID yet
    if (!shownToastsRef.current.has(activeOptimizationId)) {
      shownToastsRef.current.add(activeOptimizationId);
      if (activeOptimizationStatus === OptimizationStatus.COMPLETED) {
        toast.success('Optimization completed');
      } else if (activeOptimizationStatus === OptimizationStatus.CANCELLED) {
        toast.info('Optimization cancelled');
      }
    }
  }, [
    activeOptimizationData?.status,
    progressData?.status,
    activeOptimizationId,
  ]);

  const isRunning = !!activeOptimizationId;

  const handleSaveOptimizationPreferences = async (
    data: UpdateOptimizationPreferencesDto,
  ) => {
    try {
      await updateOptimizationPreferencesMutation.mutateAsync(data);
      toast.success('Optimization settings saved');
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? humanizeOptimizationSettingsErrorMessage(error.message)
          : 'Failed to save optimization settings';

      toast.error(errorMessage);
      throw error;
    }
  };

  const handleStartOptimization = async (preset: OptimizationPreset) => {
    if (isStartingOptimization) return;

    setIsStartingOptimization(true);

    try {
      const presetLabel = `${preset.charAt(0)}${preset.slice(1).toLowerCase()}`;

      toast.info(`Starting ${presetLabel} optimization...`);

      const result = await runOptimization({
        name: `Optimization ${new Date().toLocaleDateString('id-ID')} - ${paginatedOptimizations?.meta?.totalItems ? paginatedOptimizations.meta.totalItems + 1 : 1}`,
        algorithmType: AlgorithmType.HYBRID,
        preset,
      });

      const optimizationId =
        result?.id ??
        ('optimization' in result ? result.optimization?.id : undefined);

      toast.success(`${presetLabel} optimization started successfully`);

      if (optimizationId) {
        setActiveOptimizationId(optimizationId);
        await navigate({
          to: '/optimization/monitor/$id',
          params: { id: optimizationId },
        });
      }
    } catch (error) {
      console.error('Failed to start optimization:', error);
      toast.error('Failed to start optimization. Please try again.');
    } finally {
      setIsStartingOptimization(false);
    }
  };

  const handleStopOptimization = async (id: string) => {
    try {
      await cancelOptimization(id);
      if (activeOptimizationId === id) {
        setActiveOptimizationId(null);
      }
      toast.info('Optimization stopped');
    } catch (error) {
      toast.error('Failed to stop optimization');
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;
    try {
      await deleteOptimizationMutation.mutateAsync(itemToDelete);
      if (activeOptimizationId === itemToDelete) {
        setActiveOptimizationId(null);
      }
      toast.success('Optimization deleted successfully');
    } catch (error) {
      toast.error('Failed to delete optimization');
    } finally {
      setDeleteDialogOpen(false);
      setItemToDelete(null);
    }
  };

  const handleRename = async () => {
    if (!itemToRename || !newName.trim()) return;
    // Rename is UI-local until the backend exposes a persisted rename endpoint.
    toast.success(`Renamed to "${newName}"`);
    setRenameDialogOpen(false);
    setItemToRename(null);
    setNewName('');
  };

  const handleDownloadTimetablePdf = async (
    item: OptimizationListItem,
    variant: 'color' | 'plain' = 'color',
    basis: 'class' | 'lecturer' | 'summary' = 'class',
  ) => {
    if (item.status !== OptimizationStatus.COMPLETED) return;
    if (
      downloadingTimetablePdf?.optimizationId === item.id &&
      downloadingTimetablePdf.variant === variant &&
      downloadingTimetablePdf.basis === basis
    ) {
      return;
    }

    setDownloadingTimetablePdf({
      optimizationId: item.id,
      variant,
      basis,
    });

    try {
      const result = await exportTimetablePdfMutation.mutateAsync({
        id: item.id,
        variant,
        basis,
      });
      downloadBase64File({
        ...result,
        filename:
          result.filename ||
          (basis === 'lecturer'
            ? `timetable-${item.id}-${new Date().toISOString().split('T')[0]}-lecturer.pdf`
            : `timetable-${item.id}-${new Date().toISOString().split('T')[0]}.pdf`),
      });

      toast.success(
        basis === 'lecturer'
          ? 'Timetable PDF by lecturer downloaded successfully'
          : 'Timetable PDF downloaded successfully',
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Failed to download timetable PDF',
      );
    } finally {
      setDownloadingTimetablePdf(null);
    }
  };

  const listItems = paginatedOptimizations?.data
    ? transformToOptimizationListItems(paginatedOptimizations.data)
    : [];
  const totalOptimizations = paginatedOptimizations?.meta?.totalItems || 0;
  const showEmptyOptimizationState =
    !isLoadingOptimizations && totalOptimizations === 0;

  const startOptimizationFlow = () => {
    setStartRequestNonce((current) => current + 1);
  };

  return (
    <>
      <DashboardHeader
        title="Optimization"
        description="Manage and monitor SA + Tabu Search optimization jobs"
      />
      <main className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 border border-primary/20">
                <Sparkles className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">
                  Optimization Jobs
                </h2>
                <p className="text-sm text-muted-foreground">
                  {totalOptimizations} job
                  {totalOptimizations !== 1 ? 's' : ''} total in{' '}
                  {getActiveSemesterLabel(generalSettings)}
                </p>
              </div>
            </div>

            <OptimizationStartSheet
              generalSettings={generalSettings}
              isSavingPreferences={
                updateOptimizationPreferencesMutation.isPending
              }
              isStartingOptimization={isStartingOptimization}
              startRequestNonce={startRequestNonce}
              onSavePreferences={handleSaveOptimizationPreferences}
              onStartOptimization={handleStartOptimization}
            />
          </div>

          {showEmptyOptimizationState ? (
            <VersionEmptyState
              icon={Sparkles}
              title={`Belum ada hasil optimasi untuk ${getActiveSemesterLabel(generalSettings)}`}
              description="Semester aktif ini belum punya riwayat optimasi. Pastikan master data semester ini sudah terisi, lalu jalankan optimasi pertama untuk membuat hasil yang terisolasi per versi akademik."
              semesterLabel={getActiveSemesterLabel(generalSettings)}
              primaryActionLabel="Start first optimization"
              onPrimaryAction={startOptimizationFlow}
              settingsLabel="Lihat versi di settings"
            />
          ) : null}

          {/* Active Optimization Indicator */}
          {isRunning && activeOptimizationData && progressData && (
            <ActiveOptimizationCard
              data={{
                optimizationId: activeOptimizationId!,
                iteration: progressData.iteration || 0,
                currentCost: progressData.currentCost || 0,
                bestCost: progressData.bestCost || 0,
                temperature: progressData.temperature || 0,
                hardViolations: progressData.hardViolations || 0,
                softViolations: progressData.softViolations || 0,
                tabuHits: progressData.tabuHits || 0,
                tabuSize: progressData.tabuSize || 0,
                progress: progressData.progress || 0,
                initialCost: progressData.initialCost || 0,
                improvement: progressData.improvement || 0,
                timestamp: Date.now(),
                acceptedMoves: progressData.acceptedMoves || 0,
                rejectedMoves: progressData.rejectedMoves || 0,
                totalReheats: progressData.totalReheats || 0,
                convergenceIteration: progressData.convergenceIteration || 0,
                stagnationCount: progressData.stagnationCount || 0,
                phase: progressData.phase || 'phase1',
              }}
              maxIterations={
                activeOptimizationData.parameters?.maxIterations ||
                activeOptimizationData.config?.maxIterations ||
                20000
              }
              onStop={() => handleStopOptimization(activeOptimizationId!)}
              isStopping={false}
            />
          )}

          {!showEmptyOptimizationState ? (
            <OptimizationListSection
              downloadingTimetablePdf={downloadingTimetablePdf}
              handleDownloadTimetablePdf={(item, variant, basis) => {
                void handleDownloadTimetablePdf(item, variant, basis);
              }}
              handleStopOptimization={(id) => {
                void handleStopOptimization(id);
              }}
              isLoadingOptimizations={isLoadingOptimizations}
              listItems={listItems}
              pageSize={pageSize}
              paginatedOptimizations={paginatedOptimizations}
              setDeleteDialogOpen={setDeleteDialogOpen}
              setItemToDelete={setItemToDelete}
              setPage={setPage}
              setPageSize={setPageSize}
              onShareTimetable={setShareTarget}
            />
          ) : null}
        </div>
      </main>

      <OptimizationDeleteDialog
        deleteDialogOpen={deleteDialogOpen}
        handleDelete={() => {
          void handleDelete();
        }}
        handleRename={() => {
          void handleRename();
        }}
        newName={newName}
        renameDialogOpen={renameDialogOpen}
        setDeleteDialogOpen={setDeleteDialogOpen}
        setItemToDelete={setItemToDelete}
        setNewName={setNewName}
        setRenameDialogOpen={setRenameDialogOpen}
      />
      <TimetableShareDialog
        open={!!shareTarget}
        optimizationId={shareTarget?.id ?? null}
        optimizationName={shareTarget?.name ?? null}
        onOpenChange={(open) => {
          if (!open) setShareTarget(null);
        }}
      />
    </>
  );
}
