'use client'

import {
  Calendar,
  MapPin,
  Users,
} from 'lucide-react'

import { DashboardHeader } from '@/components/dashboard-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScheduleGridWrapper } from '@/components/schedule/schedule-grid-wrapper'
import { ScheduleEditSheet } from '@/components/schedule/schedule-edit-sheet'
import {
  getTipDialogState as getSharedTipDialogState,
  getTipDismissStorageKey as buildTipDismissStorageKey,
  persistTipDismissForSession as persistSharedTipDismissForSession,
} from '@/components/schedule/schedule-tip-state'
import { DAYS, getCanonicalProdiLabel, getProdiColor } from '@/lib/schedule-types'
import type {
  ScheduleSimpleProps,
  ScheduleSimpleSegment,
} from '@/components/schedule-simple/schedule-simple.types'
import {
  BASIS_LABELS,
  fullDayLabels,
  getEntryIdentity,
} from '@/components/schedule-simple/schedule-simple-selectors'
import { useScheduleSimpleState } from '@/components/schedule-simple/use-schedule-simple-state'
import { ScheduleSimpleDialogs } from '@/components/schedule-simple/schedule-simple-dialogs'
import { ScheduleSimpleToolbar } from '@/components/schedule-simple/schedule-simple-toolbar'

export const VIEW_SIMPLE_TIP_DISMISS_KEY_PREFIX = 'view-simple-tip-dismissed'

export type { ScheduleSimpleSegment }
export {
  buildScheduleSimpleSegments,
  isBreakDropTargetTime,
} from '@/components/schedule-simple/schedule-simple-segments'
export {
  filterScheduleByBasis,
  getEntryIdentity,
  getNextFindIndex,
  getOrderedFindMatches,
} from '@/components/schedule-simple/schedule-simple-selectors'

export function getTipDismissStorageKey(sessionId: string): string {
  return buildTipDismissStorageKey(VIEW_SIMPLE_TIP_DISMISS_KEY_PREFIX, sessionId)
}

export function getTipDialogState(
  sessionId: string | null | undefined,
  storage: Pick<Storage, 'getItem'>,
): { isTipDismissed: boolean; isTipDialogOpen: boolean } {
  return getSharedTipDialogState(VIEW_SIMPLE_TIP_DISMISS_KEY_PREFIX, sessionId, storage)
}

export function persistTipDismissForSession(
  sessionId: string | null | undefined,
  storage: Pick<Storage, 'setItem'>,
): boolean {
  return persistSharedTipDismissForSession(
    VIEW_SIMPLE_TIP_DISMISS_KEY_PREFIX,
    sessionId,
    storage,
  )
}

export function ScheduleSimple({
  data,
  optimizationId,
  initialBasis = 'class',
  onBasisChange,
}: ScheduleSimpleProps = {}) {
  const {
    baselineValidationResult,
    bulkSaveMutation,
    canSaveChanges,
    draftChanges,
    draftSignature,
    draftStatusClass,
    draftStatusLabel,
    effectiveOptimizationId,
    entriesByDay,
    editingEntry,
    filteredSchedule,
    focusedEntryIdentity,
    gridFocusRequest,
    groupedHardViolations,
    groupedSoftViolations,
    handleBasisChange,
    handleCardEditRequest,
    handleCheckConstraints,
    handleConstraintDialogOpenChange,
    handleDismissTip,
    handleDiscardFromQuickActions,
    handleFindNext,
    handleGridEntrySaveRequest,
    handleOpenConstraintsFromQuickActions,
    handleResetZoom,
    handleSave,
    handleSaveFromQuickActions,
    handleScheduleChangeRequest,
    handleZoomIn,
    handleZoomOut,
    hardViolationCount,
    hasPendingChanges,
    highlightedEntryIdentities,
    isCheckingBaseline,
    isConstraintDialogOpen,
    isDraftViolationView,
    isEditOpen,
    isFullscreen,
    isQuickActionLoading,
    isQuickActionsDialogOpen,
    isTipDialogOpen,
    isTipDismissed,
    lastCheckedSignature,
    modalResult,
    nextFindPositionLabel,
    orderedFindMatches,
    pageTitle,
    prodiLegendItems,
    QuickActionIcon,
    quickActionButtonClass,
    quickActionButtonLabel,
    rooms,
    scheduleState,
    selectedValue,
    selectionOptions,
    setFocusContainerElement,
    setIsEditOpen,
    setIsQuickActionsDialogOpen,
    setIsTipDialogOpen,
    setScheduleState,
    setSelectedValue,
    setViewMode,
    toggleFullscreen,
    validateMutation,
    viewBasis,
    viewDescription,
    viewMode,
    zoomLevel,
  } = useScheduleSimpleState({ data, optimizationId, initialBasis, onBasisChange })

  return (
    <>
      <DashboardHeader
        title={pageTitle}
        description="Schedule view with drag and drop editing"
      />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
            <div className="mx-auto max-w-full space-y-6">
              <ScheduleSimpleToolbar
                baselineValidationResult={baselineValidationResult}
                draftChangesCount={draftChanges.length}
                draftStatusClass={draftStatusClass}
                draftStatusLabel={draftStatusLabel}
                hasPendingChanges={hasPendingChanges}
                isFullscreen={isFullscreen}
                nextFindPositionLabel={nextFindPositionLabel}
                onBasisChange={handleBasisChange}
                onFindNext={handleFindNext}
                onSelectedValueChange={setSelectedValue}
                onToggleFullscreen={toggleFullscreen}
                onViewModeChange={setViewMode}
                orderedFindMatchesCount={orderedFindMatches.length}
                pageTitle={pageTitle}
                selectedValue={selectedValue}
                selectionOptions={selectionOptions}
                viewBasis={viewBasis}
                viewDescription={viewDescription}
                viewMode={viewMode}
              />

              {/* Schedule Content */}
              <div
                ref={setFocusContainerElement}
                className={`relative ${isFullscreen ? 'h-screen w-screen overflow-auto bg-background p-6' : ''}`}
              >
                <Card className={`border-border/60 shadow-sm ${isFullscreen ? 'min-h-full' : ''}`}>
                  <CardHeader className="pb-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-4">
                        <CardTitle className="min-w-0 flex-1 text-lg truncate">
                          {selectedValue
                            ? viewMode === 'grid'
                              ? `Highlight: ${selectedValue}`
                              : `${selectedValue} Schedule`
                            : `Select ${BASIS_LABELS[viewBasis]}`}
                        </CardTitle>
                        {isFullscreen && viewMode === 'grid' && (
                          <div className="flex items-center gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleZoomOut}
                              className="h-7 px-2 text-xs"
                            >
                              −
                            </Button>
                            <span className="text-xs text-muted-foreground min-w-[50px] text-center">
                              {Math.round(zoomLevel * 100)}%
                            </span>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleZoomIn}
                              className="h-7 px-2 text-xs"
                            >
                              +
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleResetZoom}
                              className="h-7 px-2 text-xs"
                            >
                              Reset
                            </Button>
                          </div>
                        )}
                      </div>
                      <Badge variant="secondary" className="shrink-0">
                        {viewMode === 'grid' ? scheduleState.schedule.length : filteredSchedule.length} Entries
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    {viewMode === 'grid' ? (
                      <ScheduleGridWrapper
                        zoomLevel={isFullscreen ? zoomLevel : 1}
                        data={scheduleState}
                        onDataChange={setScheduleState}
                        density="compact"
                        interactionMode="direct-edit"
                        enableMobileDirectEditAssist
                        highlightedEntryIdentities={highlightedEntryIdentities}
                        dimNonHighlighted={!!selectedValue}
                        focusRequest={gridFocusRequest}
                        onEntrySaveRequest={handleGridEntrySaveRequest}
                        onScheduleChangeRequest={handleScheduleChangeRequest}
                      />
                    ) : (
                    /* List View */
                    <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                      {DAYS.map((day) => {
                        const dayEntries = entriesByDay[day]
                        if (!dayEntries || dayEntries.length === 0) return null

                        return (
                          <div key={day} className="space-y-2">
                            <h4 className="font-semibold text-sm text-muted-foreground sticky top-0 bg-card py-2 border-b">
                              {fullDayLabels[day]}
                            </h4>
                            <div className="space-y-2">
                              {dayEntries.map((entry) => {
                                const colors = getProdiColor(entry.prodi)
                                const prodiLabel = getCanonicalProdiLabel(entry.prodi)
                                return (
                                  <div
                                    key={getEntryIdentity(entry)}
                                    data-list-entry-identity={getEntryIdentity(entry)}
                                    className={`flex items-start gap-3 rounded-lg border p-3 border-l-4 transition-colors ${colors.bg} ${colors.border} ${
                                      focusedEntryIdentity === getEntryIdentity(entry)
                                        ? 'ring-2 ring-primary/70 animate-pulse'
                                        : ''
                                    }`}
                                  >
                                    <div className="flex flex-col items-center min-w-[70px] text-center">
                                      <span className="text-xs font-medium text-muted-foreground">
                                        {entry.timeSlot.startTime}
                                      </span>
                                      <span className="text-[10px] text-muted-foreground">
                                        {entry.timeSlot.endTime}
                                      </span>
                                      <Badge variant="secondary" className="mt-1 text-[9px]">
                                        {entry.sks} SKS
                                      </Badge>
                                    </div>
                                    
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0 flex-1">
                                          <h5 className="font-medium text-sm truncate">{entry.className}</h5>
                                          <p className={`truncate text-xs ${colors.text}`}>{prodiLabel}</p>
                                        </div>
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() => handleCardEditRequest(entry)}
                                           className="h-7 shrink-0 px-2 text-xs"
                                        >
                                          Edit
                                        </Button>
                                      </div>
                                      
                                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                                        <span className="flex items-center gap-1">
                                           <MapPin className="h-3 w-3 shrink-0" />
                                           <span className="min-w-0 truncate">{entry.room}</span>
                                        </span>
                                        <span className="flex items-center gap-1">
                                           <Users className="h-3 w-3 shrink-0" />
                                          {entry.participants} mhs
                                        </span>
                                        {entry.needsLab && (
                                          <Badge variant="outline" className="text-[9px]">
                                            Lab
                                          </Badge>
                                        )}
                                      </div>
                                      
                                      {entry.lecturers.length > 0 && (
                                         <p className="mt-1 break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">
                                          Dosen: {entry.lecturers.join(', ')}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        )
                      })}
                      
                      {filteredSchedule.length === 0 && (
                        <div className="text-center py-12 text-muted-foreground">
                          <Calendar className="h-12 w-12 mx-auto mb-3 opacity-20" />
                          <p>No schedule entries for {BASIS_LABELS[viewBasis].toLowerCase()} {selectedValue}</p>
                          <p className="text-sm mt-1">Select another {BASIS_LABELS[viewBasis].toLowerCase()} or adjust draft entries</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Legend */}
                  <div className="mt-6 flex flex-wrap gap-2 border-t pt-4">
                    <span className="text-xs text-muted-foreground mr-2">Program Studi:</span>
                    {prodiLegendItems.map((item) => (
                      <Badge
                        key={item.id}
                        variant="outline"
                        className={`text-[10px] ${item.className}`}
                      >
                        {item.label}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
              </div>
            </div>
      </main>

      <ScheduleSimpleDialogs
        bulkSavePending={bulkSaveMutation.isPending}
        canSaveChanges={canSaveChanges}
        draftChangesCount={draftChanges.length}
        draftSignature={draftSignature}
        draftStatusLabel={draftStatusLabel}
        effectiveOptimizationId={effectiveOptimizationId}
        groupedHardViolations={groupedHardViolations}
        groupedSoftViolations={groupedSoftViolations}
        hardViolationCount={hardViolationCount}
        isCheckingBaseline={isCheckingBaseline}
        isConstraintDialogOpen={isConstraintDialogOpen}
        isDraftViolationView={isDraftViolationView}
        isQuickActionLoading={isQuickActionLoading}
        isQuickActionsDialogOpen={isQuickActionsDialogOpen}
        isTipDialogOpen={isTipDialogOpen}
        isTipDismissed={isTipDismissed}
        lastCheckedSignature={lastCheckedSignature}
        modalResult={modalResult}
        onCheckConstraints={() => { void handleCheckConstraints() }}
        onConstraintDialogOpenChange={handleConstraintDialogOpenChange}
        onDismissTip={handleDismissTip}
        onDiscardFromQuickActions={handleDiscardFromQuickActions}
        onOpenConstraintsFromQuickActions={handleOpenConstraintsFromQuickActions}
        onSaveFromQuickActions={() => { void handleSaveFromQuickActions() }}
        QuickActionIcon={QuickActionIcon}
        quickActionButtonClass={quickActionButtonClass}
        quickActionButtonLabel={quickActionButtonLabel}
        setIsQuickActionsDialogOpen={setIsQuickActionsDialogOpen}
        setIsTipDialogOpen={setIsTipDialogOpen}
        validatePending={validateMutation.isPending}
        viewMode={viewMode}
      />

      {/* Edit sheet */}
      <ScheduleEditSheet
        entry={editingEntry}
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        onSave={handleSave}
        availableRooms={rooms}
        scheduleEntries={scheduleState.schedule}
        interactionMode="direct-edit"
      />
    </>
  )
}
