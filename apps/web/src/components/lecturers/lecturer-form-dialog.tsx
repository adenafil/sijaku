import { useEffect, useMemo, useRef, useState } from 'react'
import {
  useLecturer,
  useCreateLecturer,
  useUpdateLecturer,
  useAddResearchDay,
  useRemoveResearchDay,
  useAddPreferredTime,
  useRemovePreferredTime,
} from '@/integrations/api/lecturers'
import { useProgramStudi } from '@/integrations/api/program-studi'
import { useRooms } from '@/integrations/api/rooms'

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
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Check, Loader2, Plus, X } from 'lucide-react'
import { toast } from 'sonner'

interface LecturerFormDialogProps {
  lecturerId: string | null
  isOpen: boolean
  onClose: () => void
}

interface FormData {
  code: string
  name: string
  prodiId: string
  researchDay: string
  preferredTime: string
  transitTime: number
  maxDailyPeriods: number
  preferredRooms: string[]
}

const DAY_OPTIONS = [
  { value: 'MONDAY', label: 'Monday' },
  { value: 'TUESDAY', label: 'Tuesday' },
  { value: 'WEDNESDAY', label: 'Wednesday' },
  { value: 'THURSDAY', label: 'Thursday' },
  { value: 'FRIDAY', label: 'Friday' },
  { value: 'SATURDAY', label: 'Saturday' },
]

const DAY_LABEL_BY_VALUE = new Map(DAY_OPTIONS.map((day) => [day.value, day.label]))
const DAY_VALUE_BY_LABEL = new Map(DAY_OPTIONS.map((day) => [day.label.toLowerCase(), day.value]))
const LEGACY_DAY_LABEL_BY_VALUE = new Map([
  ['SENIN', 'Monday'],
  ['SELASA', 'Tuesday'],
  ['RABU', 'Wednesday'],
  ['KAMIS', 'Thursday'],
  ['JUMAT', 'Friday'],
  ['SABTU', 'Saturday'],
  ['MINGGU', 'Sunday'],
])
const DAY_VALUE_BY_ALIAS = new Map([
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

function timeLabelToMinutes(value: string): number {
  const [hours, minutes] = value.split('.').map(Number)
  return hours * 60 + minutes
}

function findSlotContainingStart(minutes: number): number | null {
  const index = SLOT_TIME_RANGES.findIndex((slot) => {
    const start = timeLabelToMinutes(slot.start)
    const end = timeLabelToMinutes(slot.end)
    return minutes >= start && minutes < end
  })

  return index === -1 ? null : index + 1
}

function findSlotContainingEnd(minutes: number): number | null {
  const index = SLOT_TIME_RANGES.findIndex((slot) => {
    const start = timeLabelToMinutes(slot.start)
    const end = timeLabelToMinutes(slot.end)
    return minutes > start && minutes <= end
  })

  return index === -1 ? null : index + 1
}

function formatSlotToTime(slot: number): string {
  return SLOT_TIME_RANGES[slot - 1]?.start ?? SLOT_TIME_RANGES[0].start
}

function formatSlotEndToTime(slot: number): string {
  return SLOT_TIME_RANGES[slot - 1]?.end ?? SLOT_TIME_RANGES[0].end
}

function parsePreferredTimeInput(preferredTime: string): Array<{ day: string; startSlot: number; endSlot: number }> {
  if (!preferredTime.trim()) return []

  const entries = preferredTime
    .split(/[\n,]+/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)

  const parsed: Array<{ day: string; startSlot: number; endSlot: number }> = []

  entries.forEach((entry, index) => {
    const match = entry.match(/^(\d{1,2})[.:](\d{2})\s*-\s*(\d{1,2})[.:](\d{2})\s+(.+)$/i)

    if (!match) {
      throw new Error(`Invalid preferred time format at entry ${index + 1}: "${entry}"`)
    }

    const [, startHourStr, startMinStr, endHourStr, endMinStr, dayRaw] = match
    const dayKey = dayRaw.trim().toLowerCase()
    const day = DAY_VALUE_BY_ALIAS.get(dayKey) ?? DAY_VALUE_BY_LABEL.get(dayKey) ?? dayRaw.trim().toUpperCase()

    if (!DAY_LABEL_BY_VALUE.has(day)) {
      throw new Error(`Invalid day at entry ${index + 1}: "${dayRaw}"`)
    }

    const startMinutes = Number(startHourStr) * 60 + Number(startMinStr)
    const endMinutes = Number(endHourStr) * 60 + Number(endMinStr)

    const startSlot = findSlotContainingStart(startMinutes)
    const endSlot = findSlotContainingEnd(endMinutes)

    if (
      startSlot === null ||
      endSlot === null ||
      startSlot > endSlot
    ) {
      throw new Error(
        `Preferred time entry ${index + 1} is outside supported slot range (07.30 - 21.00): "${entry}"`
      )
    }

    parsed.push({
      day,
      startSlot,
      endSlot,
    })
  })

  return parsed
}

export function LecturerFormDialog({ lecturerId, isOpen, onClose }: LecturerFormDialogProps) {
  const isEditing = !!lecturerId
  const { data: lecturer, isPending: isLoadingLecturer, fetchStatus } = useLecturer(lecturerId || '')
  const { data: programStudiList, isPending: isLoadingProgramStudi } = useProgramStudi()
  const {
    data: roomsResponse,
    isPending: isLoadingRooms,
    isError: isRoomsError,
    error: roomsError,
  } = useRooms({ page: 1, limit: 100 })
  
  // Only show loading state when query is actually fetching, not when disabled
  const isActuallyLoadingLecturer = isEditing && isLoadingLecturer && fetchStatus === 'fetching'
  
  const createLecturer = useCreateLecturer()
  const updateLecturer = useUpdateLecturer()
  const addResearchDay = useAddResearchDay()
  const removeResearchDay = useRemoveResearchDay()
  const addPreferredTime = useAddPreferredTime()
  const removePreferredTime = useRemovePreferredTime()
  const roomsList = roomsResponse?.data ?? []
  
  const [formData, setFormData] = useState<FormData>({
    code: '',
    name: '',
    prodiId: '',
    researchDay: '',
    preferredTime: '',
    transitTime: 15,
    maxDailyPeriods: 4,
    preferredRooms: [],
  })
  const [roomSearchQuery, setRoomSearchQuery] = useState('')
  const hasUserEditedFormRef = useRef(false)
  const lastHydratedLecturerIdRef = useRef<string | null>(null)

  const filteredRooms = useMemo(() => {
    return roomsList.filter((room) => {
      if (!roomSearchQuery.trim()) return true
      const query = roomSearchQuery.toLowerCase()
      return room.code.toLowerCase().includes(query) || room.name.toLowerCase().includes(query)
    })
  }, [roomSearchQuery, roomsList])

  const resetForm = () => {
    hasUserEditedFormRef.current = false
    lastHydratedLecturerIdRef.current = null
    setFormData({
      code: '',
      name: '',
      prodiId: '',
      researchDay: '',
      preferredTime: '',
      transitTime: 15,
      maxDailyPeriods: 4,
      preferredRooms: [],
    })
    setRoomSearchQuery('')
  }

  const updateFormData = (patch: Partial<FormData>) => {
    hasUserEditedFormRef.current = true
    setFormData((prev) => ({ ...prev, ...patch }))
  }

  const updateFormDataWith = (updater: (prev: FormData) => FormData) => {
    hasUserEditedFormRef.current = true
    setFormData(updater)
  }

  const isSubmitting =
    createLecturer.isPending ||
    updateLecturer.isPending ||
    addResearchDay.isPending ||
    removeResearchDay.isPending ||
    addPreferredTime.isPending ||
    removePreferredTime.isPending ||
    isActuallyLoadingLecturer ||
    isLoadingProgramStudi

  useEffect(() => {
    if (!isOpen || !lecturer) return
    if (hasUserEditedFormRef.current) return
    if (lastHydratedLecturerIdRef.current === lecturer.id) return

    const preferredRooms = (lecturer.preferredRoom || '')
      .split(',')
      .map((room) => room.trim())
      .filter((room) => room.length > 0)

    const researchDayRaw = lecturer.researchDays?.[0]?.day || ''
    const researchDay =
      DAY_VALUE_BY_ALIAS.get(researchDayRaw.trim().toLowerCase()) ??
      researchDayRaw
    const preferredTime = (lecturer.preferredTimes || [])
      .map((item) => {
        const dayLabel =
          DAY_LABEL_BY_VALUE.get(item.day) ||
          LEGACY_DAY_LABEL_BY_VALUE.get(item.day) ||
          item.day
        const start = formatSlotToTime(item.startSlot ?? 1)
        const end = formatSlotEndToTime(item.endSlot ?? 2)
        return `${start} - ${end} ${dayLabel}`
      })
      .join(', ')

    setFormData({
      code: lecturer.code,
      name: lecturer.name,
      prodiId: lecturer.prodiId,
      researchDay,
      preferredTime,
      transitTime: lecturer.transitTime,
      maxDailyPeriods: lecturer.maxDailyPeriods,
      preferredRooms,
    })
    lastHydratedLecturerIdRef.current = lecturer.id
  }, [isOpen, lecturer])

  async function syncResearchDay(targetLecturerId: string, researchDay: string) {
    const currentDays = (lecturer?.researchDays || []).map((item) => item.day)

    await Promise.all(
      currentDays
        .filter((day) => day !== researchDay)
        .map((day) => removeResearchDay.mutateAsync({ lecturerId: targetLecturerId, day }))
    )

    if (researchDay && !currentDays.includes(researchDay)) {
      await addResearchDay.mutateAsync({ lecturerId: targetLecturerId, data: { day: researchDay } })
    }
  }

  async function syncPreferredTimes(targetLecturerId: string, preferredTimeText: string) {
    const parsed = parsePreferredTimeInput(preferredTimeText)
    const currentTimes = lecturer?.preferredTimes || []

    await Promise.all(
      currentTimes.map((item) =>
        removePreferredTime.mutateAsync({ lecturerId: targetLecturerId, timeId: item.id })
      )
    )

    await Promise.all(
      parsed.map((item) =>
        addPreferredTime.mutateAsync({
          lecturerId: targetLecturerId,
          data: {
            day: item.day,
            startSlot: item.startSlot,
            endSlot: item.endSlot,
          },
        })
      )
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      const {
        researchDay,
        preferredTime,
        preferredRooms,
        ...lecturerData
      } = formData

      const submitData = {
        ...lecturerData,
        preferredRoom: preferredRooms.join(', '),
      }

      let targetLecturerId: string
      
      if (isEditing && lecturerId) {
        const saved = await updateLecturer.mutateAsync({ id: lecturerId, data: submitData })
        targetLecturerId = saved.id
        toast.success('Lecturer updated successfully')
      } else {
        const saved = await createLecturer.mutateAsync(submitData)
        targetLecturerId = saved.id
        toast.success('Lecturer created successfully')
      }

      await syncResearchDay(targetLecturerId, researchDay)
      await syncPreferredTimes(targetLecturerId, preferredTime)

      onClose()
      resetForm()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save lecturer')
    }
  }

  return (
    <Sheet open={isOpen} onOpenChange={(open) => {
      if (!open) {
        onClose()
        resetForm()
      }
    }}>
      <SheetContent className="sm:max-w-2xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{isEditing ? 'Edit Lecturer' : 'Add New Lecturer'}</SheetTitle>
          <SheetDescription>
            {isEditing
              ? 'Update the lecturer details below.'
              : 'Fill in the details to add a new lecturer.'}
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

          <div className="space-y-2">
            <Label>Research Day</Label>
            <Select
              value={formData.researchDay || '__none__'}
              onValueChange={(value) => updateFormData({ researchDay: value === '__none__' ? '' : value })}
              disabled={isSubmitting}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select day" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">None</SelectItem>
                {DAY_OPTIONS.map((day) => (
                  <SelectItem key={day.value} value={day.value}>{day.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Preferred Time</Label>
            <Textarea
              value={formData.preferredTime}
              onChange={(e) => updateFormData({ preferredTime: e.target.value })}
              placeholder="e.g., 18.30 - 21.00 Thursday, 18.30 - 21.00 Friday"
              disabled={isSubmitting}
              rows={4}
              className="resize-y"
            />
            <p className="text-xs text-muted-foreground">
              Format: 18.30 - 21.00 Thursday, 18.30 - 21.00 Friday, 07.30 - 16.20 Saturday
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Transit Time (Minutes)</Label>
              <Input
                type="number"
                min={0}
                value={formData.transitTime}
                onChange={(e) => updateFormData({ transitTime: Number(e.target.value) })}
                disabled={isSubmitting}
              />
            </div>

            <div className="space-y-2">
              <Label>Max Daily Periods</Label>
              <Input
                type="number"
                min={1}
                max={10}
                value={formData.maxDailyPeriods}
                onChange={(e) => updateFormData({ maxDailyPeriods: Number(e.target.value) })}
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="space-y-2 border-t pt-4">
            <Label htmlFor="preferredRooms">Preferred Rooms</Label>
            <Input
              id="preferredRooms"
              value={roomSearchQuery}
              onChange={(e) => setRoomSearchQuery(e.target.value)}
              placeholder="Search rooms by code or name"
              disabled={isSubmitting || isLoadingRooms}
            />

            {formData.preferredRooms.length > 0 && (
              <div className="flex flex-wrap gap-2 rounded-md border border-border/60 bg-muted/20 p-2">
                {formData.preferredRooms.map((roomCode, index) => (
                  <Badge key={roomCode} variant="secondary" className="gap-1.5 pr-1">
                    <span>{index + 1}. {roomCode}</span>
                    <button
                      type="button"
                      className="rounded-sm p-0.5 hover:bg-muted"
                      onClick={() => {
                        updateFormDataWith((prev) => ({
                          ...prev,
                          preferredRooms: prev.preferredRooms.filter((code) => code !== roomCode),
                        }))
                      }}
                      disabled={isSubmitting}
                      aria-label={`Remove room ${roomCode}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            <ScrollArea className="h-44 rounded-md border border-border/60">
              <div className="p-1">
                {filteredRooms.map((room) => {
                  const selected = formData.preferredRooms.includes(room.code)
                  return (
                    <button
                      key={room.id}
                      type="button"
                      className="flex w-full items-center justify-between rounded-sm px-3 py-2 text-left text-sm hover:bg-muted"
                      onClick={() => {
                        updateFormDataWith((prev) => ({
                          ...prev,
                          preferredRooms: selected
                            ? prev.preferredRooms.filter((code) => code !== room.code)
                            : [...prev.preferredRooms, room.code],
                        }))
                      }}
                      disabled={isSubmitting}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{room.code}</p>
                        <p className="truncate text-xs text-muted-foreground">{room.name}</p>
                      </div>
                      {selected && <Check className="h-4 w-4 text-primary" />}
                    </button>
                  )
                })}

                {roomsList.length === 0 && (
                  <p className="px-3 py-6 text-center text-sm text-muted-foreground">No rooms available</p>
                )}

                {roomsList.length > 0 && filteredRooms.length === 0 && (
                  <p className="px-3 py-6 text-center text-sm text-muted-foreground">No rooms match your search</p>
                )}
              </div>
            </ScrollArea>

            <p className="text-xs text-muted-foreground">Select one or more rooms. Selection order sets priority.</p>
            {isRoomsError && (
              <p className="text-xs text-destructive">
                Failed to load rooms: {roomsError instanceof Error ? roomsError.message : 'Unknown error'}
              </p>
            )}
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
