import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  useCourse,
  useCreateCourse,
  useUpdateCourse,
  useReplaceCourseLecturers,
  useAssignRoom,
  useRemoveRoom,
} from '@/integrations/api/courses'
import { useAllLecturers } from '@/integrations/api/lecturers'
import { RoomType, useRooms } from '@/integrations/api/rooms'
import { useProgramStudi } from '@/integrations/api/program-studi'
import { CourseJenis, ClassType } from '@/integrations/api/courses'
import type { Course } from '@/integrations/api/courses/courses.types'

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Check, Loader2, Plus, X } from 'lucide-react'
import { toast } from 'sonner'

interface CourseFormDialogProps {
  courseId: string | null
  isOpen: boolean
  onClose: () => void
}

interface CourseAudienceFormRow {
  prodiId: string
  className: string
}

interface FormData {
  classes: CourseAudienceFormRow[]
  code: string
  name: string
  sks: number
  jenis: CourseJenis
  peserta: number
  classType: ClassType
  shouldOnTheLab: boolean
  lecturerIds: string[]
  rooms: string[]
}

const COURSES_KEY = 'courses'

function createEmptyAudienceRow(): CourseAudienceFormRow {
  return {
    prodiId: '',
    className: '',
  }
}

function getRoomIneligibilityReason(
  room: { capacity: number; type: RoomType },
  peserta: number,
  shouldOnTheLab: boolean,
): string | null {
  if (room.capacity < peserta) {
    return `Capacity ${room.capacity} is below ${peserta} students.`
  }

  if (shouldOnTheLab && room.type !== RoomType.LAB_MULTIMEDIA) {
    return 'Room is not a lab.'
  }

  return null
}

export function CourseFormDialog({ courseId, isOpen, onClose }: CourseFormDialogProps) {
  const queryClient = useQueryClient()
  const hasHydratedFormRef = useRef(false)
  const isEditing = !!courseId
  const { data: course, isPending: isLoadingCourse, fetchStatus } = useCourse(courseId || '')
  const { data: lecturersList = [] } = useAllLecturers()
  const {
    data: roomsResponse,
    isPending: isLoadingRooms,
    isError: isRoomsError,
    error: roomsError,
  } = useRooms({ page: 1, limit: 100 })
  const { data: programStudiList, isPending: isLoadingProgramStudi } = useProgramStudi()
  
  const replaceCourseLecturers = useReplaceCourseLecturers()
  const assignRoom = useAssignRoom()
  const removeRoom = useRemoveRoom()
  
  // Only show loading state when query is actually fetching, not when disabled
  const isActuallyLoadingCourse = isEditing && isLoadingCourse && fetchStatus === 'fetching'
  
  const createCourse = useCreateCourse()
  const updateCourse = useUpdateCourse()
  const roomsList = roomsResponse?.data ?? []
  const roomMap = new Map(roomsList.map((room) => [room.id, room] as const))
  const selectedRoomCodeMap = new Map(
    [...(course?.rooms ?? course?.preferredRooms ?? [])]
      .map((assignment) => [assignment.room?.id, assignment.room?.code] as const)
      .filter((entry): entry is [string, string] => Boolean(entry[0] && entry[1]))
  )
  
  const [formData, setFormData] = useState<FormData>({
    classes: [createEmptyAudienceRow()],
    code: '',
    name: '',
    sks: 3,
    jenis: CourseJenis.WAJIB,
    peserta: 30,
    classType: ClassType.PAGI,
    shouldOnTheLab: false,
    lecturerIds: [],
    rooms: [],
  })
  const [roomSearchQuery, setRoomSearchQuery] = useState('')
  const [lecturerSearchQuery, setLecturerSearchQuery] = useState('')

  const resetForm = () => {
    hasHydratedFormRef.current = false
    setFormData({
      classes: [createEmptyAudienceRow()],
      code: '',
      name: '',
      sks: 3,
      jenis: CourseJenis.WAJIB,
      peserta: 30,
      classType: ClassType.PAGI,
      shouldOnTheLab: false,
      lecturerIds: [],
      rooms: [],
    })
    setRoomSearchQuery('')
    setLecturerSearchQuery('')
  }

  const isSubmitting = createCourse.isPending || updateCourse.isPending || replaceCourseLecturers.isPending || assignRoom.isPending || removeRoom.isPending || isActuallyLoadingCourse || isLoadingProgramStudi
  const normalizedParticipants = Number.isFinite(formData.peserta) && formData.peserta > 0 ? formData.peserta : 0
  const selectedRooms = formData.rooms.map((roomId) => {
    const room = roomMap.get(roomId)
    const label = room?.code ?? selectedRoomCodeMap.get(roomId) ?? roomId
    const reason = room
      ? getRoomIneligibilityReason(room, normalizedParticipants, formData.shouldOnTheLab)
      : null

    return {
      roomId,
      room,
      label,
      reason,
      isEligible: reason === null,
    }
  })
  const invalidSelectedRooms = selectedRooms.filter((selectedRoom) => !selectedRoom.isEligible)
  const eligibleRooms = roomsList.filter((room) =>
    getRoomIneligibilityReason(room, normalizedParticipants, formData.shouldOnTheLab) === null,
  )
  const filteredSelectableRooms = eligibleRooms.filter((room) => {
    if (!roomSearchQuery.trim()) return true
    const query = roomSearchQuery.toLowerCase()
    return room.code.toLowerCase().includes(query) || room.name.toLowerCase().includes(query)
  })

  const lecturerMap = new Map(lecturersList.map((lecturer) => [lecturer.id, lecturer] as const))
  const selectedLecturers = formData.lecturerIds
    .map((lecturerId) => lecturerMap.get(lecturerId))
    .filter((lecturer): lecturer is NonNullable<typeof lecturer> => Boolean(lecturer))
  const filteredLecturers = lecturersList.filter((lecturer) => {
    if (formData.lecturerIds.includes(lecturer.id)) return false
    if (!lecturerSearchQuery.trim()) return true

    const query = lecturerSearchQuery.toLowerCase()
    const searchableText = [
      lecturer.code,
      lecturer.name,
      lecturer.prodi?.name ?? '',
      lecturer.prodi?.code ?? '',
    ]
      .join(' ')
      .toLowerCase()

    return searchableText.includes(query)
  })

  useEffect(() => {
    if (!isOpen) {
      hasHydratedFormRef.current = false
      return
    }

    hasHydratedFormRef.current = false
  }, [courseId, isOpen])

  useEffect(() => {
    if (!isOpen || hasHydratedFormRef.current || !course || lecturersList.length === 0) {
      return
    }

    const courseRooms = course.rooms ?? course.preferredRooms ?? []
    const rooms = [...courseRooms]
      .sort((a, b) => (a.room?.code ?? '').localeCompare(b.room?.code ?? ''))
      .map((assignment) => assignment.room?.id?.trim())
      .filter((roomId): roomId is string => Boolean(roomId))
    const lecturerIds = [...(course.lecturers ?? [])]
      .sort((left, right) => left.position - right.position)
      .map((assignment) => assignment.lecturer?.id?.trim())
      .filter((lecturerId): lecturerId is string => Boolean(lecturerId))

    setFormData({
      classes: course.classes.length > 0
        ? course.classes.map((courseClass) => ({
            prodiId: courseClass.prodiId,
            className: courseClass.className,
          }))
        : [createEmptyAudienceRow()],
      code: course.code,
      name: course.name,
      sks: course.sks,
      jenis: course.jenis,
      peserta: course.peserta,
      classType: course.classType,
      shouldOnTheLab: course.shouldOnTheLab,
      lecturerIds,
      rooms,
    })

    hasHydratedFormRef.current = true
  }, [course, isOpen, lecturersList])

  async function syncRooms(
    targetCourseId: string,
    roomIds: string[],
    currentCourse?: Course
  ) {
    const currentAssignments = ((currentCourse?.rooms ?? currentCourse?.preferredRooms ?? []) as Array<{
      room?: { id?: string }
      roomId?: string
    }>)
      .map((assignment) => assignment.room?.id ?? assignment.roomId)
      .filter((roomId): roomId is string => Boolean(roomId))

    const currentRoomIds = new Set(currentAssignments)
    const targetRoomIds = new Set(roomIds)

    const removeOps: Promise<void>[] = []
    const addOps: Promise<void>[] = []

    for (const currentRoomId of currentAssignments) {
      if (!targetRoomIds.has(currentRoomId)) {
        removeOps.push(removeRoom.mutateAsync({ courseId: targetCourseId, roomId: currentRoomId }))
      }
    }

    for (const roomId of roomIds) {
      if (!currentRoomIds.has(roomId)) {
        addOps.push(
          assignRoom.mutateAsync({
            courseId: targetCourseId,
            data: { roomId },
          })
        )
      }
    }

    await Promise.all(removeOps)
    await Promise.all(addOps)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const normalizedClasses = formData.classes
      .map((item) => ({
        prodiId: item.prodiId.trim(),
        className: item.className.trim().toUpperCase(),
      }))
      .filter((item) => item.prodiId.length > 0 || item.className.length > 0)

    if (normalizedClasses.length === 0) {
      toast.error('Add at least one class audience before saving the course')
      return
    }

    if (normalizedClasses.some((item) => item.prodiId.length === 0 || item.className.length === 0)) {
      toast.error('Every audience row must include both Program Studi and class name')
      return
    }

    if (formData.lecturerIds.length === 0) {
      toast.error('Select at least one lecturer before saving the course')
      return
    }
    
    try {
      const { 
        lecturerIds,
        rooms,
        ...courseData 
      } = formData
      const payload = {
        ...courseData,
        classes: normalizedClasses,
      }
      
      let targetCourseId: string
      let savedCourse: Course
      
      // Step 1: Create or update course (without lecturers)
      if (isEditing && courseId) {
        savedCourse = await updateCourse.mutateAsync({ id: courseId, data: payload })
        targetCourseId = savedCourse.id
        toast.success('Course updated successfully')
      } else {
        savedCourse = await createCourse.mutateAsync(payload)
        targetCourseId = savedCourse.id
        toast.success('Course created successfully')
      }
      
      // Step 2: Sync lecturers
      await replaceCourseLecturers.mutateAsync({
        courseId: targetCourseId,
        data: { lecturerIds },
      })

      // Step 2b: Sync rooms
      await syncRooms(targetCourseId, rooms, course || undefined)

      // Step 3: Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: [COURSES_KEY] })
      queryClient.invalidateQueries({ queryKey: [COURSES_KEY, targetCourseId] })
      
      onClose()
      resetForm()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save course')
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
          <SheetTitle>{isEditing ? 'Edit Course' : 'Add New Course'}</SheetTitle>
          <SheetDescription>
            {isEditing
              ? 'Update the course details below.'
              : 'Fill in the details to add a new course.'}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mx-4 space-y-4 pb-24">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Course Code</Label>
              <Input
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                placeholder="e.g., IF101"
                disabled={isSubmitting}
              />
            </div>

            <div className="space-y-2">
              <Label>Audience Summary</Label>
              <div className="min-h-10 rounded-md border border-dashed bg-muted/20 px-3 py-2 text-sm text-muted-foreground">
                {formData.classes
                  .map((item) => item.className.trim())
                  .filter(Boolean)
                  .join(', ') || 'No class audience added yet'}
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-border/60 bg-muted/10 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <Label>Class Audiences</Label>
                <p className="text-sm text-muted-foreground">
                  One course can target multiple Program Studi. Each class row must match the prodi code prefix, for example `TIP-2A` for TIP.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setFormData((prev) => ({
                  ...prev,
                  classes: [...prev.classes, createEmptyAudienceRow()],
                }))}
                disabled={isSubmitting || isLoadingProgramStudi}
              >
                <Plus className="mr-2 size-4" />
                Add Class
              </Button>
            </div>

            <div className="space-y-3">
              {formData.classes.map((item, index) => (
                <div key={`${index}-${item.prodiId}-${item.className}`} className="grid grid-cols-1 gap-3 rounded-md border bg-background p-3 md:grid-cols-[1.3fr_1fr_auto] md:items-end">
                  <div className="space-y-2">
                    <Label>Program Studi {index + 1}</Label>
                    <Select
                      value={item.prodiId}
                      onValueChange={(value) => {
                        setFormData((prev) => ({
                          ...prev,
                          classes: prev.classes.map((audience, audienceIndex) =>
                            audienceIndex === index ? { ...audience, prodiId: value } : audience,
                          ),
                        }))
                      }}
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
                              {prodi.code} · {prodi.name}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Class Name</Label>
                    <Input
                      value={item.className}
                      onChange={(e) => {
                        const value = e.target.value
                        setFormData((prev) => ({
                          ...prev,
                          classes: prev.classes.map((audience, audienceIndex) =>
                            audienceIndex === index ? { ...audience, className: value } : audience,
                          ),
                        }))
                      }}
                      placeholder="e.g., TIP-2A"
                      disabled={isSubmitting}
                    />
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setFormData((prev) => ({
                        ...prev,
                        classes: prev.classes.length === 1
                          ? [createEmptyAudienceRow()]
                          : prev.classes.filter((_, audienceIndex) => audienceIndex !== index),
                      }))
                    }}
                    disabled={isSubmitting}
                    aria-label={`Remove audience row ${index + 1}`}
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
          
          {/* Course Name */}
          <div className="space-y-2">
            <Label>Course Name</Label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., Programming Basics"
              disabled={isSubmitting}
            />
          </div>
          
          {/* SKS, Peserta, Class Type */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label>SKS</Label>
              <Input
                type="number"
                value={formData.sks}
                onChange={(e) => setFormData({ ...formData, sks: Number(e.target.value) })}
                min={1}
                max={6}
                disabled={isSubmitting}
              />
            </div>
            
            <div className="space-y-2">
              <Label>Students</Label>
              <Input
                type="number"
                value={formData.peserta}
                onChange={(e) => setFormData({ ...formData, peserta: Number(e.target.value) })}
                min={1}
                disabled={isSubmitting}
              />
            </div>
            
            <div className="space-y-2">
              <Label>Class Type</Label>
              <Select
                value={formData.classType}
                onValueChange={(value: ClassType) => setFormData({ ...formData, classType: value })}
                disabled={isSubmitting}
              >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ClassType.PAGI}>Morning (Pagi)</SelectItem>
                  <SelectItem value={ClassType.SORE}>Afternoon (Sore)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          
          {/* Jenis */}
          <div className="space-y-2">
            <Label>Type (Jenis)</Label>
            <Select
              value={formData.jenis}
              onValueChange={(value: CourseJenis) => setFormData({ ...formData, jenis: value })}
              disabled={isSubmitting}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={CourseJenis.WAJIB}>Wajib (Required)</SelectItem>
                <SelectItem value={CourseJenis.PILIHAN}>Pilihan (Elective)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          {/* Should be on Lab */}
          <div className="flex items-center space-x-2">
            <Checkbox
              checked={formData.shouldOnTheLab}
              onCheckedChange={(checked) => setFormData({ ...formData, shouldOnTheLab: checked as boolean })}
              disabled={isSubmitting}
            />
            <Label className="cursor-pointer">Should be in the lab</Label>
          </div>

          {/* Rooms */}
          <div className="space-y-2 border-t pt-4">
            <Label htmlFor="rooms">Rooms</Label>
            <Input
              id="rooms"
              value={roomSearchQuery}
              onChange={(e) => setRoomSearchQuery(e.target.value)}
              placeholder="Search rooms by code or name"
              disabled={isSubmitting || isLoadingRooms}
            />

            {formData.rooms.length > 0 && (
              <div className="flex flex-wrap gap-2 rounded-md border border-border/60 bg-muted/20 p-2">
                {selectedRooms.map(({ roomId, label, reason, room }, index) => {
                  const badgeClassName = reason
                    ? 'gap-1.5 border-destructive/30 bg-destructive/10 pr-1 text-destructive'
                    : 'gap-1.5 pr-1'

                  return (
                    <Badge key={roomId} variant="secondary" className={badgeClassName}>
                      <span className="flex flex-col items-start gap-0.5 py-0.5">
                        <span>{index + 1}. {label}</span>
                        {room && (
                          <span className="text-[10px] font-normal opacity-80">
                            Capacity {room.capacity} · {room.type === RoomType.LAB_MULTIMEDIA ? 'Lab' : 'Theory'}
                          </span>
                        )}
                        {reason && (
                          <span className="text-[10px] font-normal">{reason}</span>
                        )}
                      </span>
                      <button
                        type="button"
                        className="rounded-sm p-0.5 hover:bg-muted"
                        onClick={() => {
                          setFormData((prev) => ({
                            ...prev,
                            rooms: prev.rooms.filter((id) => id !== roomId),
                          }))
                        }}
                        disabled={isSubmitting}
                        aria-label={`Remove room ${label}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  )
                })}
              </div>
            )}

            {invalidSelectedRooms.length > 0 && (
              <p className="text-xs text-destructive">
                {invalidSelectedRooms.length} selected room{invalidSelectedRooms.length > 1 ? 's are' : ' is'} no longer eligible for the current student count or lab requirement.
              </p>
            )}

            <ScrollArea className="h-44 rounded-md border border-border/60">
              <div className="p-1">
                {filteredSelectableRooms.map((room) => {
                    const selected = formData.rooms.includes(room.id)
                    return (
                      <button
                        key={room.id}
                        type="button"
                        className="flex w-full items-center justify-between rounded-sm px-3 py-2 text-left text-sm hover:bg-muted"
                        onClick={() => {
                          setFormData((prev) => ({
                            ...prev,
                            rooms: selected
                              ? prev.rooms.filter((id) => id !== room.id)
                              : [...prev.rooms, room.id],
                          }))
                        }}
                        disabled={isSubmitting}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">{room.code}</p>
                          <p className="truncate text-xs text-muted-foreground">{room.name}</p>
                          <p className="truncate text-[11px] text-muted-foreground/80">
                            Capacity {room.capacity} · {room.type === RoomType.LAB_MULTIMEDIA ? 'Lab' : 'Theory'}
                          </p>
                        </div>
                        {selected && <Check className="h-4 w-4 text-primary" />}
                      </button>
                    )
                  })}

                {roomsList.length === 0 && (
                  <p className="px-3 py-6 text-center text-sm text-muted-foreground">No rooms available</p>
                )}

                {roomsList.length > 0 && filteredSelectableRooms.length === 0 && (
                  <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                    {roomSearchQuery.trim()
                      ? 'No rooms match your search and current eligibility filters'
                      : 'No rooms match the current student count and lab requirement'}
                  </p>
                )}
              </div>
            </ScrollArea>

            <p className="text-xs text-muted-foreground">
              Select one or more rooms allowed for this course.
            </p>
            <p className="text-xs text-muted-foreground">
              Visible rooms are filtered by the current student count and lab requirement.
            </p>
            {isRoomsError && (
              <p className="text-xs text-destructive">
                Failed to load rooms: {roomsError instanceof Error ? roomsError.message : 'Unknown error'}
              </p>
            )}
          </div>

          <div className="space-y-2 border-t pt-4">
            <Label htmlFor="lecturers" className="text-base font-semibold">Lecturers</Label>
            <Input
              id="lecturers"
              value={lecturerSearchQuery}
              onChange={(e) => setLecturerSearchQuery(e.target.value)}
              placeholder="Search lecturers by code, name, or prodi"
              disabled={isSubmitting}
            />

            {selectedLecturers.length > 0 && (
              <div className="flex flex-wrap gap-2 rounded-md border border-border/60 bg-muted/20 p-2">
                {selectedLecturers.map((lecturer, index) => (
                  <Badge key={lecturer.id} variant="secondary" className="gap-1.5 pr-1">
                    <span className="flex flex-col items-start gap-0.5 py-0.5">
                      <span>{index + 1}. {lecturer.code} - {lecturer.name}</span>
                      <span className="text-[10px] font-normal opacity-80">
                        {lecturer.prodi?.name ?? 'Unknown prodi'}{lecturer.prodi?.code ? ` · ${lecturer.prodi.code}` : ''}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="rounded-sm p-0.5 hover:bg-muted"
                      onClick={() => {
                        setFormData((prev) => ({
                          ...prev,
                          lecturerIds: prev.lecturerIds.filter((id) => id !== lecturer.id),
                        }))
                      }}
                      disabled={isSubmitting}
                      aria-label={`Remove lecturer ${lecturer.code}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            <ScrollArea className="h-44 rounded-md border border-border/60">
              <div className="p-1">
                {filteredLecturers.map((lecturer) => (
                  <button
                    key={lecturer.id}
                    type="button"
                    className="flex w-full items-center justify-between rounded-sm px-3 py-2 text-left text-sm hover:bg-muted"
                    onClick={() => {
                      setFormData((prev) => ({
                        ...prev,
                        lecturerIds: [...prev.lecturerIds, lecturer.id],
                      }))
                    }}
                    disabled={isSubmitting}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{lecturer.code} - {lecturer.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {lecturer.prodi?.name ?? 'Unknown prodi'}{lecturer.prodi?.code ? ` · ${lecturer.prodi.code}` : ''}
                      </p>
                    </div>
                    <Plus className="h-4 w-4 text-primary" />
                  </button>
                ))}

                {lecturersList.length === 0 && (
                  <p className="px-3 py-6 text-center text-sm text-muted-foreground">No lecturers available</p>
                )}

                {lecturersList.length > 0 && filteredLecturers.length === 0 && (
                  <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                    {lecturerSearchQuery.trim()
                      ? 'No lecturers match your search'
                      : 'All lecturers are already selected'}
                  </p>
                )}
              </div>
            </ScrollArea>

            <p className="text-xs text-muted-foreground">
              Select one or more lecturers. Order is preserved for display and export.
            </p>
          </div>
          
          {/* Submit Buttons */}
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
              {isEditing ? 'Update Course' : 'Add Course'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
