import { useEffect, useState } from 'react'
import {
  useCourse,
  useCreateCourse,
  useUpdateCourse,
} from '@/integrations/api/courses'
import { useLecturers } from '@/integrations/api/lecturers'
import { useProgramStudi } from '@/integrations/api/program-studi'
import { CourseJenis, ClassType } from '@/integrations/api/courses'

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
}

export function CourseFormDialog({ courseId, isOpen, onClose }: CourseFormDialogProps) {
  const isEditing = !!courseId
  const { data: course, isPending: isLoadingCourse, fetchStatus } = useCourse(courseId || '')
  const { data: lecturersResponse } = useLecturers()
  const lecturersList = lecturersResponse?.data || []
  const { data: programStudiList, isPending: isLoadingProgramStudi } = useProgramStudi()
  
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
    })
  }

  const isSubmitting = createCourse.isPending || updateCourse.isPending || isActuallyLoadingCourse || isLoadingProgramStudi

  useEffect(() => {
    if (course) {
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
        lecturerId1: course.lecturers?.[0]?.lecturer?.id || '',
        lecturerId2: course.lecturers?.[1]?.lecturer?.id || '',
      })
    }
  }, [course])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      const { lecturerId1, lecturerId2, ...courseData } = formData
      
      if (isEditing && courseId) {
        await updateCourse.mutateAsync({ id: courseId, data: courseData })
        toast.success('Course updated successfully')
      } else {
        await createCourse.mutateAsync(courseData)
        toast.success('Course created successfully')
      }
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

          {/* Lecturers Section */}
          <div className="border-t pt-4 space-y-4">
            <Label className="text-base font-semibold">Lecturers</Label>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Primary Lecturer</Label>
                <Select
                  value={formData.lecturerId1 || "__none__"}
                  onValueChange={(value) => setFormData({ ...formData, lecturerId1: value === "__none__" ? "" : value })}
                  disabled={isSubmitting}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select lecturer" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {lecturersList?.map((l) => (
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
                <Label>Secondary Lecturer</Label>
                <Select
                  value={formData.lecturerId2 || "__none__"}
                  onValueChange={(value) => setFormData({ ...formData, lecturerId2: value === "__none__" ? "" : value })}
                  disabled={isSubmitting}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select lecturer" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {lecturersList?.map((l) => (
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
