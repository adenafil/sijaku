import { useEffect, useState } from 'react'
import {
  useLecturer,
  useCreateLecturer,
  useUpdateLecturer,
} from '@/integrations/api/lecturers'
import { useProgramStudi } from '@/integrations/api/program-studi'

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
import { Loader2 } from 'lucide-react'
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
  nidn: string
  transitTime: number
  maxDailyPeriods: number
  preferredRoom: string
}

export function LecturerFormDialog({ lecturerId, isOpen, onClose }: LecturerFormDialogProps) {
  const isEditing = !!lecturerId
  const { data: lecturer, isPending: isLoadingLecturer, fetchStatus } = useLecturer(lecturerId || '')
  const { data: programStudiList, isPending: isLoadingProgramStudi } = useProgramStudi()
  
  // Only show loading state when query is actually fetching, not when disabled
  const isActuallyLoadingLecturer = isEditing && isLoadingLecturer && fetchStatus === 'fetching'
  
  const createLecturer = useCreateLecturer()
  const updateLecturer = useUpdateLecturer()
  
  const [formData, setFormData] = useState<FormData>({
    code: '',
    name: '',
    prodiId: '',
    nidn: '',
    transitTime: 15,
    maxDailyPeriods: 4,
    preferredRoom: '',
  })

  const resetForm = () => {
    setFormData({
      code: '',
      name: '',
      prodiId: '',
      nidn: '',
      transitTime: 15,
      maxDailyPeriods: 4,
      preferredRoom: '',
    })
  }

  const isSubmitting = createLecturer.isPending || updateLecturer.isPending || isActuallyLoadingLecturer || isLoadingProgramStudi

  useEffect(() => {
    if (lecturer) {
      setFormData({
        code: lecturer.code,
        name: lecturer.name,
        prodiId: lecturer.prodiId,
        nidn: lecturer.nidn || '',
        transitTime: lecturer.transitTime,
        maxDailyPeriods: lecturer.maxDailyPeriods,
        preferredRoom: lecturer.preferredRoom || '',
      })
    }
  }, [lecturer])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      const { nidn, ...lecturerData } = formData
      const submitData = {
        ...lecturerData,
        ...(nidn ? { nidn } : {}),
      }
      
      if (isEditing && lecturerId) {
        await updateLecturer.mutateAsync({ id: lecturerId, data: submitData })
        toast.success('Lecturer updated successfully')
      } else {
        await createLecturer.mutateAsync(submitData)
        toast.success('Lecturer created successfully')
      }
      onClose()
      resetForm()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save lecturer')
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
            {isEditing ? 'Edit Lecturer' : 'Add New Lecturer'}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Lecturer Code and Name */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Lecturer Code</Label>
              <Input
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                placeholder="e.g., NGT"
                disabled={isSubmitting}
              />
            </div>
            
            <div className="space-y-2">
              <Label>NIDN</Label>
              <Input
                value={formData.nidn}
                onChange={(e) => setFormData({ ...formData, nidn: e.target.value })}
                placeholder="e.g., 1234567890"
                disabled={isSubmitting}
              />
            </div>
          </div>
          
          {/* Full Name */}
          <div className="space-y-2">
            <Label>Full Name</Label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., Dr. Nama Lengkap"
              disabled={isSubmitting}
            />
          </div>
          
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
          
          {/* Transit Time and Max Daily Periods */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Transit Time (minutes)</Label>
              <Input
                type="number"
                value={formData.transitTime}
                onChange={(e) => setFormData({ ...formData, transitTime: Number(e.target.value) })}
                min={0}
                disabled={isSubmitting}
              />
            </div>
            
            <div className="space-y-2">
              <Label>Max Daily Periods</Label>
              <Input
                type="number"
                value={formData.maxDailyPeriods}
                onChange={(e) => setFormData({ ...formData, maxDailyPeriods: Number(e.target.value) })}
                min={1}
                max={10}
                disabled={isSubmitting}
              />
            </div>
          </div>
          
          {/* Preferred Rooms */}
          <div className="space-y-2">
            <Label>Preferred Rooms</Label>
            <Input
              value={formData.preferredRoom}
              onChange={(e) => setFormData({ ...formData, preferredRoom: e.target.value })}
              placeholder="e.g., CM-101,CM-102"
              disabled={isSubmitting}
            />
            <p className="text-xs text-muted-foreground">
              Separate multiple rooms with commas
            </p>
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
