import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  useCourse,
  useCreateCourse,
  useUpdateCourse,
  useAssignLecturer,
  useRemoveLecturer,
} from '@/integrations/api/courses'
import { useAllLecturers } from '@/integrations/api/lecturers'
import { useProgramStudi } from '@/integrations/api/program-studi'
import { CourseJenis, ClassType } from '@/integrations/api/courses'
import type { Course } from '@/integrations/api/courses/courses.types'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { Checkbox } from '@/components/ui/checkbox'
import { Loader2 } from 'lucide-react'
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
}

type LecturerType = 'PRIMARY_1' | 'PRIMARY_2' | 'EXTERNAL_1' | 'EXTERNAL_2'

const COURSES_KEY = 'courses'

export function CourseFormDialog({ courseId, isOpen, onClose }: CourseFormDialogProps) {
  const queryClient = useQueryClient()
  const isEditing = !!courseId
  const { data: course, isPending: isLoadingCourse, fetchStatus } = useCourse(courseId || '')
  const { data: lecturersList = [] } = useAllLecturers()
  const { data: programStudiList, isPending: isLoadingProgramStudi } = useProgramStudi()
  
  const assignLecturer = useAssignLecturer()
  const removeLecturer = useRemoveLecturer()
  
  // Only show loading state when query is actually fetching, not when disabled
  const isActuallyLoadingCourse = isEditing && isLoadingCourse && fetchStatus === 'fetching'
  
  const createCourse = useCreateCourse()
  const updateCourse = useUpdateCourse()
  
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
  })

  const resetForm = () => {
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
    })
  }

  const isSubmitting = createCourse.isPending || updateCourse.isPending || assignLecturer.isPending || removeLecturer.isPending || isActuallyLoadingCourse || isLoadingProgramStudi

  // Filter lecturers based on prodi code
  // Primary lecturers = non-LB (dosen dalam kampus)
  // External lecturers = LB (dosen luar biasa/luar kampus)
  const primaryLecturers = lecturersList.filter(l => l.prodi?.code !== "LB")
  const externalLecturers = lecturersList.filter(l => l.prodi?.code === "LB")
  

  useEffect(() => {
    if (course && lecturersList.length > 0) {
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
      })
    }
  }, [course, lecturersList])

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      const { 
        lecturerId1, 
        lecturerId2, 
        externalLecturerId1, 
        externalLecturerId2, 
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
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) {
        onClose()
        resetForm()
      }
    }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? 'Edit Course' : 'Add New Course'}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Program Studi Select */}
          <div className="space-y-2">
            <Label>Program Studi</Label>
            <Select
              value={formData.prodiId}
              onValueChange={(value) => setFormData({ ...formData, prodiId: value })}
              disabled={isSubmitting}
            >
              <SelectTrigger>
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
          <div className="grid grid-cols-2 gap-4">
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
          <div className="grid grid-cols-3 gap-4">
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
                <SelectTrigger>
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
              <SelectTrigger>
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

          {/* Primary Lecturers Section */}
          <div className="border-t pt-4 space-y-4">
            <Label className="text-base font-semibold">Primary Lecturers (Internal)</Label>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Primary Lecturer 1</Label>
                <Select
                  value={formData.lecturerId1 || "__none__"}
                  onValueChange={(value) => setFormData({ ...formData, lecturerId1: value === "__none__" ? "" : value })}
                  disabled={isSubmitting || !formData.prodiId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={formData.prodiId ? "Select lecturer" : "Select Program Studi first"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {primaryLecturers?.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                        <span className="truncate max-w-[250px] block" title={`${l.code} - ${l.name}`}>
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
                  <SelectTrigger>
                    <SelectValue placeholder={formData.prodiId ? "Select lecturer" : "Select Program Studi first"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {primaryLecturers?.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                        <span className="truncate max-w-[250px] block" title={`${l.code} - ${l.name}`}>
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
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>External Lecturer 1</Label>
                <Select
                  value={formData.externalLecturerId1 || "__none__"}
                  onValueChange={(value) => setFormData({ ...formData, externalLecturerId1: value === "__none__" ? "" : value })}
                  disabled={isSubmitting || !formData.prodiId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={formData.prodiId ? "Select external lecturer" : "Select Program Studi first"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {externalLecturers?.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                        <span className="truncate max-w-[250px] block" title={`${l.code} - ${l.name}`}>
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
                  <SelectTrigger>
                    <SelectValue placeholder={formData.prodiId ? "Select external lecturer" : "Select Program Studi first"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {externalLecturers?.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                        <span className="truncate max-w-[250px] block" title={`${l.code} - ${l.name}`}>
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
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEditing ? 'Update' : 'Create'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
