import { useEffect, useRef, useState } from 'react'
import {
  useLecturer,
  useCreateLecturer,
  useUpdateLecturer,
  useAddLecturerUnavailability,
  useRemoveLecturerUnavailability,
} from '@/integrations/api/lecturers'
import { useProgramStudi } from '@/integrations/api/program-studi'

import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Lecturer } from '@/integrations/api/lecturers/lecturers.types'
import { cn } from '@/lib/utils'
import {
  formatFormErrorMessage,
  validateRequiredFields,
  type FormValidationResult,
} from '@/lib/form-validation'
import { Loader2, Plus, X } from 'lucide-react'
import { toast } from 'sonner'

interface LecturerFormDialogProps {
  lecturerId: string | null
  isOpen: boolean
  onClose: () => void
}

export interface LecturerFormData {
  code: string
  name: string
  prodiId: string
}

const LECTURER_FIELD_LABELS = {
  code: 'Lecturer code',
  name: 'Lecturer name',
  prodiId: 'Program Studi',
}

export function validateLecturerFormData(formData: LecturerFormData): FormValidationResult {
  return validateRequiredFields([
    { value: formData.code, message: 'Lecturer code is required.' },
    { value: formData.name, message: 'Lecturer name is required.' },
    { value: formData.prodiId, message: 'Program Studi is required.' },
  ])
}

export interface UnavailabilityFormItem {
  day: string
  startSlot: number
  endSlot: number
}

export interface UnavailabilityRow {
  id: string
  days: string[]
  startSlot: number | null
  endSlot: number | null
}

export interface UnavailabilityValidationResult {
  issues: string[]
  rowErrors: Record<string, string>
}

const SLOT_TIME_RANGES = [
  { start: '07.30', end: '08.20' },
  { start: '08.20', end: '09.10' },
  { start: '09.10', end: '10.00' },
  { start: '10.00', end: '10.50' },
  { start: '10.50', end: '11.40' },
  { start: '11.40', end: '12.30' },
  { start: '12.30', end: '13.20' },
  { start: '13.20', end: '14.10' },
  { start: '14.10', end: '15.00' },
  { start: '15.00', end: '15.30' },
  { start: '15.30', end: '16.20' },
  { start: '16.20', end: '17.00' },
  { start: '17.10', end: '18.00' },
  { start: '18.00', end: '18.30' },
  { start: '18.30', end: '19.20' },
  { start: '19.20', end: '20.10' },
  { start: '20.10', end: '21.00' },
] as const

const DAY_OPTIONS = [
  { value: 'MONDAY', label: 'Monday' },
  { value: 'TUESDAY', label: 'Tuesday' },
  { value: 'WEDNESDAY', label: 'Wednesday' },
  { value: 'THURSDAY', label: 'Thursday' },
  { value: 'FRIDAY', label: 'Friday' },
  { value: 'SATURDAY', label: 'Saturday' },
  { value: 'SUNDAY', label: 'Sunday' },
] as const

type DayValue = (typeof DAY_OPTIONS)[number]['value']

const WEEKDAY_VALUES = DAY_OPTIONS.filter((day) => day.value !== 'SATURDAY' && day.value !== 'SUNDAY').map((day) => day.value)

const DAY_LABEL_BY_VALUE = new Map<DayValue, string>(DAY_OPTIONS.map((day) => [day.value, day.label]))
const DAY_ORDER = new Map<DayValue, number>(DAY_OPTIONS.map((day, index) => [day.value, index]))

const DAY_VALUE_BY_ALIAS = new Map<string, DayValue>([
  ['monday', 'MONDAY'],
  ['tuesday', 'TUESDAY'],
  ['wednesday', 'WEDNESDAY'],
  ['thursday', 'THURSDAY'],
  ['friday', 'FRIDAY'],
  ['saturday', 'SATURDAY'],
  ['sunday', 'SUNDAY'],
  ['senin', 'MONDAY'],
  ['selasa', 'TUESDAY'],
  ['rabu', 'WEDNESDAY'],
  ['kamis', 'THURSDAY'],
  ['jumat', 'FRIDAY'],
  ['sabtu', 'SATURDAY'],
  ['minggu', 'SUNDAY'],
])

const SLOT_OPTIONS = SLOT_TIME_RANGES.map((slot, index) => ({
  value: index + 1,
  label: `${slot.start} - ${slot.end}`,
}))

function createUnavailabilityRow(overrides?: Partial<UnavailabilityRow>): UnavailabilityRow {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? `row-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    days: [],
    startSlot: null,
    endSlot: null,
    ...overrides,
  }
}

function normalizeDays(days: string[]): string[] {
  return [...new Set(days)].sort(
    (left, right) => (DAY_ORDER.get(left as DayValue) ?? 999) - (DAY_ORDER.get(right as DayValue) ?? 999),
  )
}

function formatSlotToRange(startSlot: number, endSlot: number, day: string): string {
  const start = SLOT_TIME_RANGES[startSlot - 1]?.start ?? SLOT_TIME_RANGES[0].start
  const end = SLOT_TIME_RANGES[endSlot - 1]?.end ?? SLOT_TIME_RANGES[0].end
  const normalizedDay = DAY_VALUE_BY_ALIAS.get(day.trim().toLowerCase()) ?? day
  const label = DAY_LABEL_BY_VALUE.get(normalizedDay as DayValue) ?? day.charAt(0) + day.slice(1).toLowerCase()
  return `${label} ${start} - ${end}`
}

function normalizeUnavailabilityItems(items: UnavailabilityFormItem[]): UnavailabilityFormItem[] {
  return [...items].sort((left, right) => {
    const byDay = (DAY_ORDER.get(left.day as DayValue) ?? 999) - (DAY_ORDER.get(right.day as DayValue) ?? 999)
    if (byDay !== 0) return byDay

    const byStart = left.startSlot - right.startSlot
    if (byStart !== 0) return byStart

    return left.endSlot - right.endSlot
  })
}

export function groupUnavailabilitiesToRows(items: UnavailabilityFormItem[]): UnavailabilityRow[] {
  const grouped = new Map<string, UnavailabilityRow>()

  for (const item of normalizeUnavailabilityItems(items)) {
    const key = `${item.startSlot}-${item.endSlot}`
    const existing = grouped.get(key)

    if (existing) {
      existing.days = normalizeDays([...existing.days, item.day])
      continue
    }

    grouped.set(key, createUnavailabilityRow({
      days: [item.day],
      startSlot: item.startSlot,
      endSlot: item.endSlot,
    }))
  }

  return [...grouped.values()].sort((left, right) => {
    const leftFirstDay = left.days[0]
    const rightFirstDay = right.days[0]
    const byDay = (DAY_ORDER.get(leftFirstDay as DayValue) ?? 999) - (DAY_ORDER.get(rightFirstDay as DayValue) ?? 999)
    if (byDay !== 0) return byDay
    return (left.startSlot ?? 999) - (right.startSlot ?? 999)
  })
}

export function expandRowsToUnavailabilities(rows: UnavailabilityRow[]): UnavailabilityFormItem[] {
  const expanded = rows.flatMap((row) => {
    if (row.startSlot === null || row.endSlot === null) return []

    return normalizeDays(row.days).map((day) => ({
      day,
      startSlot: row.startSlot!,
      endSlot: row.endSlot!,
    }))
  })

  return normalizeUnavailabilityItems(expanded)
}

export function validateUnavailabilityRows(rows: UnavailabilityRow[]): UnavailabilityValidationResult {
  const issues = new Set<string>()
  const rowErrors: Record<string, string> = {}
  const occupancyByDay = new Map<string, Array<{ rowId: string; startSlot: number; endSlot: number }>>()
  const seen = new Map<string, string>()

  for (const row of rows) {
    if (row.days.length === 0) {
      rowErrors[row.id] = 'Pick at least one day.'
      issues.add('Each range must include at least one day.')
      continue
    }

    if (row.startSlot === null || row.endSlot === null) {
      rowErrors[row.id] = 'Choose both start time and end time.'
      issues.add('Each range must include a start time and end time.')
      continue
    }

    if (row.startSlot > row.endSlot) {
      rowErrors[row.id] = 'End time must be after the start time.'
      issues.add('End time must be after the start time.')
      continue
    }

    for (const day of normalizeDays(row.days)) {
      const duplicateKey = `${day}-${row.startSlot}-${row.endSlot}`
      if (seen.has(duplicateKey)) {
        rowErrors[row.id] = 'This day and time range is duplicated.'
        issues.add('Duplicate day and time ranges are not allowed.')
        continue
      }

      seen.set(duplicateKey, row.id)

      const occupancies = occupancyByDay.get(day) ?? []
      const conflict = occupancies.find((entry) => row.startSlot! <= entry.endSlot && row.endSlot! >= entry.startSlot)

      if (conflict) {
        rowErrors[row.id] = `Overlaps with another range on ${DAY_LABEL_BY_VALUE.get(day as DayValue) ?? day}.`
        rowErrors[conflict.rowId] = rowErrors[conflict.rowId] ?? `Overlaps with another range on ${DAY_LABEL_BY_VALUE.get(day as DayValue) ?? day}.`
        issues.add('Overlapping ranges on the same day are not allowed.')
        continue
      }

      occupancies.push({ rowId: row.id, startSlot: row.startSlot, endSlot: row.endSlot })
      occupancyByDay.set(day, occupancies)
    }
  }

  return {
    issues: [...issues],
    rowErrors,
  }
}

export function buildRowsFromLecturer(lecturer?: Lecturer | null): UnavailabilityRow[] {
  return groupUnavailabilitiesToRows((lecturer?.unavailabilities || []).map((item) => ({
    day: item.day,
    startSlot: item.startSlot,
    endSlot: item.endSlot,
  })))
}

export function LecturerFormDialog({ lecturerId, isOpen, onClose }: LecturerFormDialogProps) {
  const isEditing = !!lecturerId
  const { data: lecturer, isPending: isLoadingLecturer, fetchStatus } = useLecturer(lecturerId || '')
  const { data: programStudiList, isPending: isLoadingProgramStudi } = useProgramStudi()

  const createLecturer = useCreateLecturer()
  const updateLecturer = useUpdateLecturer()
  const addUnavailability = useAddLecturerUnavailability()
  const removeUnavailability = useRemoveLecturerUnavailability()

  const [formData, setFormData] = useState<LecturerFormData>({
    code: '',
    name: '',
    prodiId: '',
  })
  const [unavailabilityRows, setUnavailabilityRows] = useState<UnavailabilityRow[]>([])
  const [unavailabilityIssues, setUnavailabilityIssues] = useState<string[]>([])
  const [unavailabilityRowErrors, setUnavailabilityRowErrors] = useState<Record<string, string>>({})
  const hasUserEditedFormRef = useRef(false)
  const lastHydratedLecturerIdRef = useRef<string | null>(null)

  const isActuallyLoadingLecturer = isEditing && isLoadingLecturer && fetchStatus === 'fetching'
  const isSubmitting =
    createLecturer.isPending ||
    updateLecturer.isPending ||
    addUnavailability.isPending ||
    removeUnavailability.isPending ||
    isActuallyLoadingLecturer ||
    isLoadingProgramStudi

  const expandedUnavailability = expandRowsToUnavailabilities(unavailabilityRows)

  const resetForm = () => {
    hasUserEditedFormRef.current = false
    lastHydratedLecturerIdRef.current = null
    setFormData({ code: '', name: '', prodiId: '' })
    setUnavailabilityRows([])
    setUnavailabilityIssues([])
    setUnavailabilityRowErrors({})
  }

  const updateFormData = (patch: Partial<LecturerFormData>) => {
    hasUserEditedFormRef.current = true
    setFormData((prev) => ({ ...prev, ...patch }))
  }

  const updateRows = (updater: (rows: UnavailabilityRow[]) => UnavailabilityRow[]) => {
    hasUserEditedFormRef.current = true
    setUnavailabilityRows((prev) => {
      const next = updater(prev)
      const validation = validateUnavailabilityRows(next)
      setUnavailabilityIssues(validation.issues)
      setUnavailabilityRowErrors(validation.rowErrors)
      return next
    })
  }

  useEffect(() => {
    if (!isOpen || !lecturer) return
    if (hasUserEditedFormRef.current) return
    if (lastHydratedLecturerIdRef.current === lecturer.id) return

    setFormData({
      code: lecturer.code,
      name: lecturer.name,
      prodiId: lecturer.prodiId,
    })

    const nextRows = buildRowsFromLecturer(lecturer)
    const validation = validateUnavailabilityRows(nextRows)
    setUnavailabilityRows(nextRows)
    setUnavailabilityIssues(validation.issues)
    setUnavailabilityRowErrors(validation.rowErrors)
    lastHydratedLecturerIdRef.current = lecturer.id
  }, [isOpen, lecturer])

  async function syncUnavailability(targetLecturerId: string, nextItems: UnavailabilityFormItem[]) {
    const current = lecturer?.unavailabilities || []

    await Promise.all(
      current.map((item) =>
        removeUnavailability.mutateAsync({ lecturerId: targetLecturerId, unavailabilityId: item.id }),
      ),
    )

    await Promise.all(
      nextItems.map((item) =>
        addUnavailability.mutateAsync({ lecturerId: targetLecturerId, data: item }),
      ),
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const formValidation = validateLecturerFormData(formData)
    if (formValidation.issues.length > 0) {
      toast.error(formValidation.issues[0])
      return
    }

    const validation = validateUnavailabilityRows(unavailabilityRows)
    setUnavailabilityIssues(validation.issues)
    setUnavailabilityRowErrors(validation.rowErrors)

    if (validation.issues.length > 0) {
      toast.error(validation.issues[0])
      return
    }

    try {
      let targetLecturerId: string

      if (isEditing && lecturerId) {
        const saved = await updateLecturer.mutateAsync({ id: lecturerId, data: formData })
        targetLecturerId = saved.id
        toast.success('Lecturer updated successfully')
      } else {
        const saved = await createLecturer.mutateAsync(formData)
        targetLecturerId = saved.id
        toast.success('Lecturer created successfully')
      }

      await syncUnavailability(targetLecturerId, expandedUnavailability)

      onClose()
      resetForm()
    } catch (error) {
      toast.error(formatFormErrorMessage(error, 'Failed to save lecturer', LECTURER_FIELD_LABELS))
    }
  }

  return (
    <Sheet open={isOpen} onOpenChange={(open) => {
      if (!open) {
        onClose()
        resetForm()
      }
    }}>
      <SheetContent className="w-full max-w-none overflow-y-auto lg:max-w-2xl">
        <SheetHeader>
          <SheetTitle>{isEditing ? 'Edit Lecturer' : 'Add New Lecturer'}</SheetTitle>
          <SheetDescription>
            {isEditing ? 'Update the lecturer details below.' : 'Fill in the details to add a new lecturer.'}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mx-4 space-y-4 pb-24">
          <div className="space-y-2">
            <Label>Lecturer Code</Label>
            <Input
              value={formData.code}
              onChange={(e) => updateFormData({ code: e.target.value })}
              placeholder="e.g., NGT"
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-2">
            <Label>Program Studi</Label>
            <Select
              value={formData.prodiId}
              onValueChange={(value) => updateFormData({ prodiId: value })}
              disabled={isSubmitting}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select Program Studi" />
              </SelectTrigger>
              <SelectContent>
                {isLoadingProgramStudi ? (
                  <SelectItem value="__loading__" disabled>Loading...</SelectItem>
                ) : programStudiList?.length === 0 ? (
                  <SelectItem value="__empty__" disabled>No Program Studi available</SelectItem>
                ) : (
                  programStudiList?.map((prodi) => (
                    <SelectItem key={prodi.id} value={prodi.id}>
                      {prodi.name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Full Name</Label>
            <Input
              value={formData.name}
              onChange={(e) => updateFormData({ name: e.target.value })}
              placeholder="e.g., Dr. Nama Lengkap"
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <Label>Unavailability</Label>
                <p className="text-xs text-muted-foreground">
                  Build one time range and apply it to multiple days like Monday to Friday in a single row.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() => updateRows((rows) => [...rows, createUnavailabilityRow()])}
              >
                <Plus className="h-4 w-4" />
                Add range
              </Button>
            </div>

            <div className="space-y-3">
              {unavailabilityRows.length === 0 ? (
                <div className="rounded-2xl border border-dashed bg-background/70 px-4 py-6 text-sm text-muted-foreground">
                  No unavailability set.
                </div>
              ) : null}

              {unavailabilityRows.map((row, index) => {
                const rowError = unavailabilityRowErrors[row.id]
                const selectedDays = normalizeDays(row.days)

                return (
                  <div
                    key={row.id}
                    className={cn(
                      'space-y-3 rounded-2xl border bg-background p-4 shadow-xs transition-colors',
                      rowError && 'border-destructive/70 bg-destructive/5',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium">Range {index + 1}</p>
                        <p className="text-xs text-muted-foreground">Select several days, then one start and end time.</p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={isSubmitting}
                        onClick={() => updateRows((rows) => rows.filter((item) => item.id !== row.id))}
                        aria-label={`Remove range ${index + 1}`}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">Days</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={isSubmitting}
                          onClick={() => updateRows((rows) => rows.map((item) => item.id === row.id ? { ...item, days: WEEKDAY_VALUES } : item))}
                        >
                          Weekdays
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={isSubmitting}
                          onClick={() => updateRows((rows) => rows.map((item) => item.id === row.id ? { ...item, days: DAY_OPTIONS.map((day) => day.value) } : item))}
                        >
                          All days
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={isSubmitting}
                          onClick={() => updateRows((rows) => rows.map((item) => item.id === row.id ? { ...item, days: [] } : item))}
                        >
                          Clear
                        </Button>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {DAY_OPTIONS.map((day) => {
                          const isSelected = selectedDays.includes(day.value)

                          return (
                            <Button
                              key={day.value}
                              type="button"
                              variant={isSelected ? 'default' : 'outline'}
                              size="sm"
                              disabled={isSubmitting}
                              className={cn(
                                'rounded-full px-3',
                                !isSelected && 'border-dashed',
                              )}
                              onClick={() => {
                                updateRows((rows) => rows.map((item) => {
                                  if (item.id !== row.id) return item

                                  const nextDays = item.days.includes(day.value)
                                    ? item.days.filter((value) => value !== day.value)
                                    : [...item.days, day.value]

                                  return { ...item, days: normalizeDays(nextDays) }
                                }))
                              }}
                            >
                              {day.label}
                            </Button>
                          )
                        })}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">Start time</Label>
                        <Select
                          value={row.startSlot?.toString() ?? ''}
                          onValueChange={(value) => updateRows((rows) => rows.map((item) => item.id === row.id ? { ...item, startSlot: Number(value) } : item))}
                          disabled={isSubmitting}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Choose start time" />
                          </SelectTrigger>
                          <SelectContent>
                            {SLOT_OPTIONS.map((slot) => (
                              <SelectItem key={slot.value} value={slot.value.toString()}>
                                {slot.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">End time</Label>
                        <Select
                          value={row.endSlot?.toString() ?? ''}
                          onValueChange={(value) => updateRows((rows) => rows.map((item) => item.id === row.id ? { ...item, endSlot: Number(value) } : item))}
                          disabled={isSubmitting}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Choose end time" />
                          </SelectTrigger>
                          <SelectContent>
                            {SLOT_OPTIONS.map((slot) => (
                              <SelectItem key={slot.value} value={slot.value.toString()}>
                                {slot.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {selectedDays.length > 0 && row.startSlot !== null && row.endSlot !== null && row.startSlot <= row.endSlot ? (
                      <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                        Applies to {selectedDays.map((day) => DAY_LABEL_BY_VALUE.get(day as DayValue)).join(', ')} at{' '}
                        {SLOT_TIME_RANGES[row.startSlot - 1]?.start} - {SLOT_TIME_RANGES[row.endSlot - 1]?.end}
                      </p>
                    ) : null}

                    {rowError ? <p className="text-xs text-destructive">{rowError}</p> : null}
                  </div>
                )
              })}
            </div>

            {expandedUnavailability.length > 0 ? (
              <div className="space-y-2 rounded-xl border border-dashed bg-background/70 p-3">
                <p className="text-xs font-medium text-foreground">Generated entries</p>
                <div className="flex flex-wrap gap-2">
                  {expandedUnavailability.map((item) => (
                    <span
                      key={`${item.day}-${item.startSlot}-${item.endSlot}`}
                      className="rounded-full border border-border/70 bg-muted/60 px-3 py-1 text-xs text-foreground"
                    >
                      {formatSlotToRange(item.startSlot, item.endSlot, item.day)}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {unavailabilityIssues.length > 0 ? (
              <div className="rounded-xl border border-destructive/60 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                {unavailabilityIssues[0]}
              </div>
            ) : null}
          </div>

          <SheetFooter className="sticky bottom-0 z-10 -mx-4 flex-col gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:flex-row">
            <SheetClose asChild>
              <Button type="button" variant="outline" disabled={isSubmitting} className="w-full sm:w-auto">
                <X className="mr-2 h-4 w-4" />
                Cancel
              </Button>
            </SheetClose>
            <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {!isSubmitting && <Plus className="mr-2 h-4 w-4" />}
              {isEditing ? 'Update Lecturer' : 'Add Lecturer'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
