import type { ScheduleEditSaveResult } from './schedule-edit.types'
import { sumViolationCount } from './schedule-violations'
import type {
  ValidateScheduleChange,
  WorkerConstraintValidationResult,
} from '@/integrations/api/schedules'
import { buildValidateScheduleChanges } from '@/lib/schedule-validation-changes'
import type { ScheduleData } from '@/lib/schedule-types'

type ValidateScheduleChangeRequest = (input: {
  optimizationId: string
  changes: ValidateScheduleChange[]
}) => Promise<WorkerConstraintValidationResult>

interface ScheduleChangeRequestOptions {
  baseScheduleState: ScheduleData
  proposedScheduleState: ScheduleData
  effectiveOptimizationId: string | null
  roomCodeToIdMap: Map<string, string>
  validateScheduleChangeRequest: ValidateScheduleChangeRequest
  applyScheduleState: (next: ScheduleData) => void
  resetDraftValidationState: () => void
  missingOptimizationMessage?: string
  hardViolationMessage?: string
  validationErrorMessage?: string
}

function buildSoftViolationWarning(addedSoftViolationCount: number): string | undefined {
  if (addedSoftViolationCount <= 0) return undefined

  return addedSoftViolationCount === 1
    ? 'Perubahan diterapkan dengan 1 soft constraint violation baru.'
    : `Perubahan diterapkan dengan ${addedSoftViolationCount} soft constraint violation baru.`
}

/**
 * Validates a full proposed schedule against the worker before committing it
 * locally so drag-drop and edit-sheet flows share the exact same boundary.
 */
export async function validateAndApplyScheduleChange({
  baseScheduleState,
  proposedScheduleState,
  effectiveOptimizationId,
  roomCodeToIdMap,
  validateScheduleChangeRequest,
  applyScheduleState,
  resetDraftValidationState,
  missingOptimizationMessage = 'Optimization ID tidak ditemukan untuk memvalidasi perubahan.',
  hardViolationMessage = 'Perubahan ini menimbulkan hard constraint violation. Pilih slot lain lalu coba lagi.',
  validationErrorMessage = 'Gagal memvalidasi perubahan jadwal.',
}: ScheduleChangeRequestOptions): Promise<ScheduleEditSaveResult> {
  if (!effectiveOptimizationId) {
    return { ok: false, error: missingOptimizationMessage }
  }

  try {
    const result = await validateScheduleChangeRequest({
      optimizationId: effectiveOptimizationId,
      changes: buildValidateScheduleChanges(
        baseScheduleState,
        proposedScheduleState,
        roomCodeToIdMap,
      ),
    })

    if (!result.canSave) {
      return { ok: false, error: hardViolationMessage }
    }

    applyScheduleState(proposedScheduleState)
    resetDraftValidationState()

    return {
      ok: true,
      warning: buildSoftViolationWarning(
        sumViolationCount(result.diff?.addedSoftViolations ?? []),
      ),
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : validationErrorMessage,
    }
  }
}
