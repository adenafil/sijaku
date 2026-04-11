import { useState, useEffect } from 'react'
import type { ScheduleInteractionMode } from './schedule-interaction'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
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
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import type { ScheduleEntry } from '@/lib/schedule-types'
import { DAYS, TIME_SLOTS, getProdiColor } from '@/lib/schedule-types'
import { calculateEndTimeWithBreaks, isBreakStartTime } from '@/lib/break-times'

export function getEditableStartTimeSlots() {
  return TIME_SLOTS.filter((slot) => !isBreakStartTime(slot.start))
}

interface ScheduleEditSheetProps {
  entry: ScheduleEntry | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSave: (entry: ScheduleEntry) => void
  availableRooms: string[]
  interactionMode?: ScheduleInteractionMode
  onDelete?: (entry: ScheduleEntry) => void
}

export function ScheduleEditSheet({
  entry,
  open,
  onOpenChange,
  onSave,
  availableRooms,
  interactionMode = 'menu',
  onDelete,
}: ScheduleEditSheetProps) {
  const [formData, setFormData] = useState<ScheduleEntry | null>(null)
  const startTimeOptions = getEditableStartTimeSlots()

  useEffect(() => {
    if (entry) {
      setFormData({ ...entry })
    }
  }, [entry])

  useEffect(() => {
    if (!formData) return

    const { endTime: computedEndTime } = calculateEndTimeWithBreaks(formData.timeSlot.startTime, formData.sks)

    if (formData.timeSlot.endTime === computedEndTime) return

    setFormData((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        timeSlot: {
          ...prev.timeSlot,
          endTime: computedEndTime,
        },
      }
    })
  }, [formData?.sks, formData?.timeSlot.startTime])

  if (!formData) return null

  const colors = getProdiColor(formData.prodi)

  const handleSave = () => {
    if (formData) {
      onSave(formData)
      onOpenChange(false)
    }
  }

  const handleDelete = () => {
    if (!formData || !onDelete) return
    onDelete(formData)
    onOpenChange(false)
  }

  const updateTimeSlot = (field: keyof typeof formData.timeSlot, value: string) => {
    setFormData({
      ...formData,
      timeSlot: {
        ...formData.timeSlot,
        [field]: value,
      },
    })
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Edit Jadwal</SheetTitle>
          <SheetDescription>
            Ubah informasi jadwal mata kuliah
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-4 mx-3 -mt-4">
          {/* Course Info Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge className={`${colors.bg} ${colors.text} border-0`}>
                {formData.prodi}
              </Badge>
                {formData.needsLab && (
                  <Badge variant="outline">Lab Required</Badge>
                )}
            </div>

            <p className="text-xs text-muted-foreground">
              Data master mata kuliah (read-only). Ubah di halaman master data.
            </p>

            <div className="grid grid-cols-1 gap-3 rounded-md border bg-muted/20 p-3 text-sm">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Nama Mata Kuliah</p>
                <p className="font-medium text-foreground">{formData.className}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Kode MK</p>
                  <p className="font-medium text-foreground">{formData.classId}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Kelas</p>
                  <p className="font-medium text-foreground">{formData.class}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">SKS</p>
                  <p className="font-medium text-foreground">{formData.sks}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Peserta</p>
                  <p className="font-medium text-foreground">{formData.participants}</p>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Dosen</p>
                <p className="font-medium text-foreground">
                  {formData.lecturers.length > 0 ? formData.lecturers.join(', ') : '-'}
                </p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Time & Room Section */}
          <div className="space-y-4">
            <h4 className="font-medium">Waktu & Ruangan</h4>

            <div className="space-y-2">
              <Label htmlFor="day">Hari</Label>
              <Select
                value={formData.timeSlot.day}
                onValueChange={(value) => updateTimeSlot('day', value)}
              >
                <SelectTrigger className='w-full'>
                  <SelectValue placeholder="Pilih hari" />
                </SelectTrigger>
                <SelectContent>
                  {DAYS.map((day) => (
                    <SelectItem key={day} value={day}>
                      {day}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startTime">Jam Mulai</Label>
                <Select
                  value={formData.timeSlot.startTime}
                  onValueChange={(value) => updateTimeSlot('startTime', value)}
                >
                  <SelectTrigger className='w-full'>
                    <SelectValue placeholder="Pilih jam mulai" />
                  </SelectTrigger>
                  <SelectContent>
                    {startTimeOptions.map((slot) => (
                      <SelectItem key={slot.start} value={slot.start}>
                        {slot.start}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="endTime">Jam Selesai</Label>
                <Input
                  id="endTime"
                  value={formData.timeSlot.endTime}
                  readOnly
                  disabled
                />
                <p className="text-xs text-muted-foreground">
                  Otomatis dari jam mulai + durasi efektif mata kuliah (SKS x 50 menit) dengan skip jam istirahat
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="room">Ruangan</Label>
              <Select
                value={formData.room}
                onValueChange={(value) =>
                  setFormData({ ...formData, room: value })
                }
              >
                <SelectTrigger className='w-full'>
                  <SelectValue placeholder="Pilih ruangan" />
                </SelectTrigger>
                <SelectContent>
                  {availableRooms.map((room) => (
                    <SelectItem key={room} value={room}>
                      {room}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <SheetFooter className="gap-2 sm:justify-between">
          {interactionMode === 'direct-edit' && onDelete ? (
            <Button variant="destructive" onClick={handleDelete}>
              Hapus Jadwal
            </Button>
          ) : (
            <div />
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button onClick={handleSave}>Simpan</Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
