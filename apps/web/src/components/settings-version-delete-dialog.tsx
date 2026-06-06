import { Loader2, TriangleAlert } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import type { AcademicVersion } from '@/integrations/api/settings'

interface SettingsVersionDeleteDialogProps {
  confirmationValue: string
  isDeleting: boolean
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  onConfirmationValueChange: (value: string) => void
  version: AcademicVersion | null
}

export function SettingsVersionDeleteDialog({
  confirmationValue,
  isDeleting,
  isOpen,
  onClose,
  onConfirm,
  onConfirmationValueChange,
  version,
}: SettingsVersionDeleteDialogProps) {
  const semesterLabel = version?.semesterLabel ?? ''
  const isConfirmationMatched = confirmationValue === semesterLabel

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => {
      if (!open && !isDeleting) {
        onClose()
      }
    }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive border border-destructive/20">
            <TriangleAlert />
          </AlertDialogMedia>
          <AlertDialogTitle>Delete Academic Version</AlertDialogTitle>
          <AlertDialogDescription>
            Deleting <strong>{semesterLabel}</strong> will permanently remove the academic version and all data for that semester, including imported master data, schedules, and optimization results. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">
            Type <strong>{semesterLabel}</strong> to confirm deletion.
          </p>
          <Input
            value={confirmationValue}
            onChange={(event) => onConfirmationValueChange(event.target.value)}
            placeholder={semesterLabel}
            disabled={isDeleting}
            aria-label="Delete academic version confirmation"
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel onClick={onClose} disabled={isDeleting}>
            Cancel
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            onClick={onConfirm}
            disabled={!version || !isConfirmationMatched || isDeleting}
          >
            {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Delete Version
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
