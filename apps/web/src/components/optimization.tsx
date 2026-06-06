'use client'

import { useState, useEffect, useRef } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Sparkles } from 'lucide-react'
import { DashboardHeader } from '@/components/dashboard-header'
import { VersionEmptyState } from '@/components/version-empty-state'
import { toast } from 'sonner'
import {
  DEFAULT_SA_CONFIG,
  buildOptimizationParamsPayload,
  type SAConfig,
} from '@/lib/optimization-types'
import {
  AlgorithmType,
  OptimizationStatus,
} from '@/integrations/api/optimization/optimization.types'
import {
  useOptimizationsWS,
  useOptimizationWS,
  useOptimizationProgressWS,
  useRunOptimizationWS,
  useDeleteOptimizationWS,
  useOptimizationWebSocket,
} from '@/integrations/api/optimization/optimization-websocket.hooks'
import { useExportOptimizationTimetablePdf } from '@/integrations/api/optimization/optimization.hooks'
import { useGeneralSettings } from '@/integrations/api/settings'
import { ActiveOptimizationCard } from '@/components/optimization/active-optimization-card'
import type { TimetablePdfDownloadState } from '@/components/optimization/optimization-download-menu-items'
import { OptimizationDeleteDialog } from '@/components/optimization/optimization-delete-dialog'
import { OptimizationListSection } from '@/components/optimization/optimization-list-section'
import { OptimizationStartSheet } from '@/components/optimization/optimization-start-sheet'
import type { OptimizationListItem } from '@/components/optimization/optimization-page.types'
import {
  selectNewestActiveOptimization,
  toggleTargetedOperatorName,
  transformToOptimizationListItems,
} from '@/components/optimization/use-optimization-page-state'
import { downloadBase64File } from '@/lib/download-file'
import { logger } from '@/lib/logger'
import { getActiveSemesterLabel } from '@/lib/academic-version'

export default function OptimizationPage() {
  const [config, setConfig] = useState<SAConfig>(DEFAULT_SA_CONFIG)
  const [expandedSections, setExpandedSections] = useState({
    core: true,
    reheating: false,
    tabu: true,
    intensification: false,
  })
  const [isStartSheetOpen, setIsStartSheetOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [itemToDelete, setItemToDelete] = useState<string | null>(null)
  const [renameDialogOpen, setRenameDialogOpen] = useState(false)
  const [itemToRename, setItemToRename] = useState<{
    id: string
    name: string
  } | null>(null)
  const [newName, setNewName] = useState('')
  const [activeOptimizationId, setActiveOptimizationId] = useState<
    string | null
  >(null)
  const [isStartingOptimization, setIsStartingOptimization] = useState(false)
  const [downloadingTimetablePdf, setDownloadingTimetablePdf] =
    useState<TimetablePdfDownloadState>(null)
  const navigate = useNavigate()
  const { data: generalSettings } = useGeneralSettings()

  // Pagination state
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Track which optimization IDs have already shown completion toast
  const shownToastsRef = useRef<Set<string>>(new Set())

  // WebSocket hooks for real-time updates
  const { data: paginatedOptimizations, isLoading: isLoadingOptimizations } =
    useOptimizationsWS({ page, pageSize })
  const { runOptimization, cancelOptimization } = useRunOptimizationWS()
  const deleteOptimizationMutation = useDeleteOptimizationWS()
  const exportTimetablePdfMutation = useExportOptimizationTimetablePdf()

  // Initialize WebSocket connection
  useOptimizationWebSocket()

  const { data: activeOptimizationData } = useOptimizationWS(
    activeOptimizationId || '',
  )
  const { data: progressData } = useOptimizationProgressWS(
    activeOptimizationId || '',
    !!activeOptimizationId,
  )

  // Auto-detect active optimization from the list
  useEffect(() => {
    const optimizations = paginatedOptimizations?.data
    if (!optimizations || optimizations.length === 0) return

    const runningOptimization = selectNewestActiveOptimization(optimizations)

    if (
      runningOptimization &&
      runningOptimization.id !== activeOptimizationId
    ) {
      logger.debug(
        '[Optimization] Auto-detected active optimization:',
        runningOptimization.id,
      )

      setActiveOptimizationId(runningOptimization.id)
    }
  }, [paginatedOptimizations, activeOptimizationId])

  // Stop polling when optimization reaches terminal state
  useEffect(() => {
    if (activeOptimizationData && activeOptimizationId) {
      const terminalStatuses = [
        OptimizationStatus.COMPLETED,
        OptimizationStatus.FAILED,
        OptimizationStatus.CANCELLED,
      ]
      if (terminalStatuses.includes(activeOptimizationData.status)) {
        logger.debug(
          `[Optimization] Terminal status detected: ${activeOptimizationData.status}, clearing active ID`,
        )
        setActiveOptimizationId(null)

        // Only show toast if we haven't shown it for this optimization ID yet
        if (!shownToastsRef.current.has(activeOptimizationId)) {
          shownToastsRef.current.add(activeOptimizationId)
          toast.success(
            `Optimization ${activeOptimizationData.status.toLowerCase()}`,
          )
        }
      }
    }
  }, [activeOptimizationData, activeOptimizationId])

  const isRunning = !!activeOptimizationId

  const updateConfig = <K extends keyof SAConfig>(
    key: K,
    value: SAConfig[K],
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }))
  }

  const updateMaxIterations = (value: number) => {
    if (!Number.isFinite(value)) return
    const rounded = Math.round(value)
    const clamped = Math.max(1_000, Math.min(1_000_000, rounded))
    updateConfig('maxIterations', clamped)
  }

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }))
  }

  const toggleTargetedOperator = (operatorName: string, enabled: boolean) => {
    setConfig((prev) => {
      return {
        ...prev,
        intensificationTargetedOperatorNames: toggleTargetedOperatorName(
          prev.intensificationTargetedOperatorNames,
          operatorName,
          enabled,
        ),
      }
    })
  }

  const handleStartOptimization = async () => {
    if (isStartingOptimization) return

    setIsStartingOptimization(true)

    try {
      const result = await runOptimization({
        name: `Optimization ${new Date().toLocaleDateString('id-ID')} - ${paginatedOptimizations?.meta?.totalItems ? paginatedOptimizations.meta.totalItems + 1 : 1}`,
        algorithmType: AlgorithmType.HYBRID,
        parameters: buildOptimizationParamsPayload(config),
      })

      const optimizationId =
        result?.id ??
        ('optimization' in result ? result.optimization?.id : undefined)

      setIsStartSheetOpen(false)
      toast.success('Optimization started successfully!')

      if (optimizationId) {
        setActiveOptimizationId(optimizationId)
        await navigate({
          to: '/optimization/monitor/$id',
          params: { id: optimizationId },
        })
      }
    } catch (error) {
      console.error('Failed to start optimization:', error)
      toast.error('Failed to start optimization. Please try again.')
    } finally {
      setIsStartingOptimization(false)
    }
  }

  const handleStopOptimization = async (id: string) => {
    try {
      await cancelOptimization(id)
      if (activeOptimizationId === id) {
        setActiveOptimizationId(null)
      }
      toast.info('Optimization stopped')
    } catch (error) {
      toast.error('Failed to stop optimization')
    }
  }

  const handleDelete = async () => {
    if (!itemToDelete) return
    try {
      await deleteOptimizationMutation.mutateAsync(itemToDelete)
      if (activeOptimizationId === itemToDelete) {
        setActiveOptimizationId(null)
      }
      toast.success('Optimization deleted successfully')
    } catch (error) {
      toast.error('Failed to delete optimization')
    } finally {
      setDeleteDialogOpen(false)
      setItemToDelete(null)
    }
  }

  const handleRename = async () => {
    if (!itemToRename || !newName.trim()) return
    // Rename is UI-local until the backend exposes a persisted rename endpoint.
    toast.success(`Renamed to "${newName}"`)
    setRenameDialogOpen(false)
    setItemToRename(null)
    setNewName('')
  }

  const handleDownloadTimetablePdf = async (
    item: OptimizationListItem,
    variant: 'color' | 'plain' = 'color',
    basis: 'class' | 'lecturer' = 'class',
  ) => {
    if (item.status !== OptimizationStatus.COMPLETED) return
    if (
      downloadingTimetablePdf?.optimizationId === item.id &&
      downloadingTimetablePdf.variant === variant &&
      downloadingTimetablePdf.basis === basis
    ) {
      return
    }

    setDownloadingTimetablePdf({
      optimizationId: item.id,
      variant,
      basis,
    })

    try {
      const result = await exportTimetablePdfMutation.mutateAsync({
        id: item.id,
        variant,
        basis,
      })
      downloadBase64File({
        ...result,
        filename:
          result.filename ||
          (basis === 'lecturer'
            ? `timetable-${item.id}-${new Date().toISOString().split('T')[0]}-lecturer.pdf`
            : `timetable-${item.id}-${new Date().toISOString().split('T')[0]}.pdf`),
      })

      toast.success(
        basis === 'lecturer'
          ? 'Timetable PDF by lecturer downloaded successfully'
          : 'Timetable PDF downloaded successfully',
      )
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Failed to download timetable PDF',
      )
    } finally {
      setDownloadingTimetablePdf(null)
    }
  }

  const listItems = paginatedOptimizations?.data
    ? transformToOptimizationListItems(paginatedOptimizations.data)
    : []
  const totalOptimizations = paginatedOptimizations?.meta?.totalItems || 0
  const showEmptyOptimizationState = !isLoadingOptimizations && totalOptimizations === 0

  return (
    <>
      <DashboardHeader title="Optimization" description="Manage and monitor SA + Tabu Search optimization jobs" />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 border border-primary/20">
                <Sparkles className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">Optimization Jobs</h2>
                <p className="text-sm text-muted-foreground">
                  {totalOptimizations} job
                  {totalOptimizations !== 1 ? "s" : ""} total in {getActiveSemesterLabel(generalSettings)}
                </p>
              </div>
            </div>

            <OptimizationStartSheet
              config={config}
              expandedSections={expandedSections}
              handleStartOptimization={handleStartOptimization}
              isStartSheetOpen={isStartSheetOpen}
              isStartingOptimization={isStartingOptimization}
              setIsStartSheetOpen={setIsStartSheetOpen}
              toggleSection={toggleSection}
              toggleTargetedOperator={toggleTargetedOperator}
              updateConfig={updateConfig}
              updateMaxIterations={updateMaxIterations}
            />
          </div>

          {showEmptyOptimizationState ? (
            <VersionEmptyState
              icon={Sparkles}
              title={`Belum ada hasil optimasi untuk ${getActiveSemesterLabel(generalSettings)}`}
              description="Semester aktif ini belum punya riwayat optimasi. Pastikan master data semester ini sudah terisi, lalu jalankan optimasi pertama untuk membuat hasil yang terisolasi per versi akademik."
              semesterLabel={getActiveSemesterLabel(generalSettings)}
              primaryActionLabel="Start first optimization"
              onPrimaryAction={() => setIsStartSheetOpen(true)}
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
                phase: progressData.phase || "phase1",
              }}
              maxIterations={activeOptimizationData.parameters?.maxIterations || activeOptimizationData.config?.maxIterations || 20000}
              onStop={() => handleStopOptimization(activeOptimizationId!)}
              isStopping={false}
            />
          )}

          {!showEmptyOptimizationState ? (
            <OptimizationListSection
              downloadingTimetablePdf={downloadingTimetablePdf}
              handleDownloadTimetablePdf={(item, variant, basis) => {
                void handleDownloadTimetablePdf(item, variant, basis)
              }}
              handleStopOptimization={(id) => { void handleStopOptimization(id) }}
              isLoadingOptimizations={isLoadingOptimizations}
              listItems={listItems}
              pageSize={pageSize}
              paginatedOptimizations={paginatedOptimizations}
              setDeleteDialogOpen={setDeleteDialogOpen}
              setItemToDelete={setItemToDelete}
              setPage={setPage}
              setPageSize={setPageSize}
            />
          ) : null}
        </div>
      </main>

      <OptimizationDeleteDialog
        deleteDialogOpen={deleteDialogOpen}
        handleDelete={() => { void handleDelete() }}
        handleRename={() => { void handleRename() }}
        newName={newName}
        renameDialogOpen={renameDialogOpen}
        setDeleteDialogOpen={setDeleteDialogOpen}
        setItemToDelete={setItemToDelete}
        setNewName={setNewName}
        setRenameDialogOpen={setRenameDialogOpen}
      />
    </>
  );
}
