import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  useCourse,
  useCreateCourse,
  useUpdateCourse,
  useAssignLecturer,
  useRemoveLecturer,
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

interface FormData {
  prodiId: string
  kelas: string
  code: string
  name: string
  sks: number
  jenis: CourseJenis
  peserta: number
  classType: ClassType
  shouldOnTheLab: boolean
  lecturerId1: string
  lecturerId2: string
  externalLecturerId1: string
  externalLecturerId2: string
  rooms: string[]
}

type LecturerType = 'PRIMARY_1' | 'PRIMARY_2' | 'EXTERNAL_1' | 'EXTERNAL_2'

const COURSES_KEY = 'courses'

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
  
  const assignLecturer = useAssignLecturer()
  const removeLecturer = useRemoveLecturer()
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
    prodiId: '',
    kelas: '',
    code: '',
    name: '',
    sks: 3,
    jenis: CourseJenis.WAJIB,
    peserta: 30,
    classType: ClassType.PAGI,
    shouldOnTheLab: false,
    lecturerId1: '',
    lecturerId2: '',
    externalLecturerId1: '',
    externalLecturerId2: '',
    rooms: [],
  })
  const [roomSearchQuery, setRoomSearchQuery] = useState('')

  const resetForm = () => {
    hasHydratedFormRef.current = false
    setFormData({
      prodiId: '',
      kelas: '',
      code: '',
      name: '',
      sks: 3,
      jenis: CourseJenis.WAJIB,
      peserta: 30,
      classType: ClassType.PAGI,
      shouldOnTheLab: false,
      lecturerId1: '',
      lecturerId2: '',
      externalLecturerId1: '',
      externalLecturerId2: '',
      rooms: [],
    })
    setRoomSearchQuery('')
  }

  const isSubmitting = createCourse.isPending || updateCourse.isPending || assignLecturer.isPending || removeLecturer.isPending || assignRoom.isPending || removeRoom.isPending || isActuallyLoadingCourse || isLoadingProgramStudi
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

  // Filter lecturers based on prodi code
  // Primary lecturers = non-LB (dosen dalam kampus)
  // External lecturers = LB (dosen luar biasa/luar kampus)
  const primaryLecturers = lecturersList.filter(l => l.prodi?.code !== "LB")
  const externalLecturers = lecturersList.filter(l => l.prodi?.code === "LB")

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

    // Helper to check if a lecturer is LB
    const isLbLecturer = (lecturerId: string | undefined): boolean => {
      if (!lecturerId) return false
      const lecturer = lecturersList.find(l => l.id === lecturerId)
      return lecturer?.prodi?.code === 'LB'
    }

    const allLecturers = course.lecturers || []

    // Get lecturers by their assigned type from API
    const assignedPrimary1 = allLecturers.find(l => l.lecturerType === 'PRIMARY_1')?.lecturer?.id
    const assignedPrimary2 = allLecturers.find(l => l.lecturerType === 'PRIMARY_2')?.lecturer?.id
    const assignedExternal1 = allLecturers.find(l => l.lecturerType === 'EXTERNAL_1')?.lecturer?.id
    const assignedExternal2 = allLecturers.find(l => l.lecturerType === 'EXTERNAL_2')?.lecturer?.id

    // Check if any primary lecturers are actually LB lecturers (wrong assignment)
    const primary1IsLb = isLbLecturer(assignedPrimary1)
    const primary2IsLb = isLbLecturer(assignedPrimary2)

    // Build final lists ensuring LB lecturers go to external fields only
    let lecturerId1 = ''
    let lecturerId2 = ''
    let externalLecturerId1 = ''
    let externalLecturerId2 = ''

    // Handle PRIMARY_1 assignment
    if (assignedPrimary1) {
      if (primary1IsLb) {
        // LB lecturer wrongly assigned as primary -> move to external
        externalLecturerId1 = assignedPrimary1
      } else {
        // Non-LB lecturer correctly assigned as primary
        lecturerId1 = assignedPrimary1
      }
    }

    // Handle PRIMARY_2 assignment
    if (assignedPrimary2) {
      if (primary2IsLb) {
        // LB lecturer wrongly assigned as primary -> move to external
        if (!externalLecturerId1) {
          externalLecturerId1 = assignedPrimary2
        } else {
          externalLecturerId2 = assignedPrimary2
        }
      } else {
        // Non-LB lecturer correctly assigned as primary
        lecturerId2 = assignedPrimary2
      }
    }

    // Handle EXTERNAL_1 assignment
    if (assignedExternal1 && isLbLecturer(assignedExternal1)) {
      if (!externalLecturerId1) {
        externalLecturerId1 = assignedExternal1
      } else if (!externalLecturerId2) {
        externalLecturerId2 = assignedExternal1
      }
    }

    // Handle EXTERNAL_2 assignment
    if (assignedExternal2 && isLbLecturer(assignedExternal2)) {
      if (!externalLecturerId1) {
        externalLecturerId1 = assignedExternal2
      } else if (!externalLecturerId2) {
        externalLecturerId2 = assignedExternal2
      }
    }

    const courseRooms = course.rooms ?? course.preferredRooms ?? []
    const rooms = [...courseRooms]
      .sort((a, b) => (a.room?.code ?? '').localeCompare(b.room?.code ?? ''))
      .map((assignment) => assignment.room?.id?.trim())
      .filter((roomId): roomId is string => Boolean(roomId))

    setFormData({
      prodiId: course.prodiId,
      kelas: course.kelas,
      code: course.code,
      name: course.name,
      sks: course.sks,
      jenis: course.jenis,
      peserta: course.peserta,
      classType: course.classType,
      shouldOnTheLab: course.shouldOnTheLab,
      lecturerId1,
      lecturerId2,
      externalLecturerId1,
      externalLecturerId2,
      rooms,
    })

    hasHydratedFormRef.current = true
  }, [course, isOpen, lecturersList])

  // Clear lecturer selections when prodi changes (only when not editing or when prodi actually changes)
  useEffect(() => {
    if (!isEditing && formData.prodiId) {
      setFormData(prev => ({
        ...prev,
        lecturerId1: '',
        lecturerId2: '',
        externalLecturerId1: '',
        externalLecturerId2: '',
      }))
    }
  }, [formData.prodiId, isEditing])

  async function syncLecturers(
    targetCourseId: string,
    newLecturers: Record<LecturerType, string>,
    currentCourse?: Course
  ) {
    // Get current lecturers from the course data
    const currentLecturers = currentCourse?.lecturers || []
    
    // Process each lecturer type
    const operations: Promise<void>[] = []
    
    for (const [type, newLecturerId] of Object.entries(newLecturers)) {
      const lecturerType = type as LecturerType
      const currentAssignment = currentLecturers.find(l => l.lecturerType === lecturerType)
      const currentLecturerId = currentAssignment?.lecturer?.id
      
      // Case 1: No change
      if (currentLecturerId === newLecturerId) continue
      
      // Case 2: Remove existing lecturer
      if (currentLecturerId && !newLecturerId) {
        operations.push(
          removeLecturer.mutateAsync({ 
            courseId: targetCourseId, 
            lecturerId: currentLecturerId,
            lecturerType: lecturerType 
          })
        )
        continue
      }
      
      // Case 3: Replace existing lecturer (remove old, add new)
      if (currentLecturerId && newLecturerId) {
        operations.push(
          removeLecturer.mutateAsync({ 
            courseId: targetCourseId, 
            lecturerId: currentLecturerId,
            lecturerType: lecturerType 
          })
        )
      }
      
      // Case 4: Add new lecturer (or replacement)
      if (newLecturerId) {
        operations.push(
          assignLecturer.mutateAsync({ 
            courseId: targetCourseId, 
            data: { 
              lecturerId: newLecturerId, 
              lecturerType: lecturerType 
            } 
          })
        )
      }
    }
    
    // Execute all operations
    await Promise.all(operations)
  }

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
    
    try {
      const { 
        lecturerId1, 
        lecturerId2, 
        externalLecturerId1, 
        externalLecturerId2, 
        rooms,
        ...courseData 
      } = formData
      
      let targetCourseId: string
      let savedCourse: Course
      
      // Step 1: Create or update course (without lecturers)
      if (isEditing && courseId) {
        savedCourse = await updateCourse.mutateAsync({ id: courseId, data: courseData })
        targetCourseId = savedCourse.id
        toast.success('Course updated successfully')
      } else {
        savedCourse = await createCourse.mutateAsync(courseData)
        targetCourseId = savedCourse.id
        toast.success('Course created successfully')
      }
      
      // Step 2: Sync lecturers
      await syncLecturers(targetCourseId, {
        PRIMARY_1: lecturerId1,
        PRIMARY_2: lecturerId2,
        EXTERNAL_1: externalLecturerId1,
        EXTERNAL_2: externalLecturerId2,
      }, course || undefined)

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
      <SheetContent className="sm:max-w-2xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{isEditing ? 'Edit Course' : 'Add New Course'}</SheetTitle>
          <SheetDescription>
            {isEditing
              ? 'Update the course details below.'
              : 'Fill in the details to add a new course.'}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mx-4 space-y-4 pb-24">
          {/* Program Studi Select */}
          <div className="space-y-2">
            <Label>Program Studi</Label>
            <Select
              value={formData.prodiId}
              onValueChange={(value) => setFormData({ ...formData, prodiId: value })}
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
          
          {/* Code and Class */}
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
              <Label>Class</Label>
              <Input
                value={formData.kelas}
                onChange={(e) => setFormData({ ...formData, kelas: e.target.value })}
                placeholder="e.g., IF-3A"
                disabled={isSubmitting}
              />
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

          {/* Primary Lecturers Section */}
          <div className="border-t pt-4 space-y-4">
            <Label className="text-base font-semibold">Primary Lecturers (Internal)</Label>
            
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Primary Lecturer 1</Label>
                <Select
                  value={formData.lecturerId1 || "__none__"}
                  onValueChange={(value) => setFormData({ ...formData, lecturerId1: value === "__none__" ? "" : value })}
                  disabled={isSubmitting || !formData.prodiId}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={formData.prodiId ? "Select lecturer" : "Select Program Studi first"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {primaryLecturers?.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                          <span className="block truncate" title={`${l.code} - ${l.name}`}>
                            {l.code} - {l.name}
                          </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Primary Lecturer 2</Label>
                <Select
                  value={formData.lecturerId2 || "__none__"}
                  onValueChange={(value) => setFormData({ ...formData, lecturerId2: value === "__none__" ? "" : value })}
                  disabled={isSubmitting || !formData.prodiId}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={formData.prodiId ? "Select lecturer" : "Select Program Studi first"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {primaryLecturers?.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                          <span className="block truncate" title={`${l.code} - ${l.name}`}>
                            {l.code} - {l.name}
                          </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* External Lecturers Section */}
          <div className="border-t pt-4 space-y-4">
            <Label className="text-base font-semibold">External Lecturers (LB)</Label>
            
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>External Lecturer 1</Label>
                <Select
                  value={formData.externalLecturerId1 || "__none__"}
                  onValueChange={(value) => setFormData({ ...formData, externalLecturerId1: value === "__none__" ? "" : value })}
                  disabled={isSubmitting || !formData.prodiId}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={formData.prodiId ? "Select external lecturer" : "Select Program Studi first"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {externalLecturers?.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                          <span className="block truncate" title={`${l.code} - ${l.name}`}>
                            {l.code} - {l.name}
                          </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>External Lecturer 2</Label>
                <Select
                  value={formData.externalLecturerId2 || "__none__"}
                  onValueChange={(value) => setFormData({ ...formData, externalLecturerId2: value === "__none__" ? "" : value })}
                  disabled={isSubmitting || !formData.prodiId}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={formData.prodiId ? "Select external lecturer" : "Select Program Studi first"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {externalLecturers?.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                          <span className="block truncate" title={`${l.code} - ${l.name}`}>
                            {l.code} - {l.name}
                          </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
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
