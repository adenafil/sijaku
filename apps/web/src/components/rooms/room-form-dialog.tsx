import { useEffect, useState } from 'react'
import {
  useRoom,
  useCreateRoom,
  useUpdateRoom,
} from '@/integrations/api/rooms'
import { RoomLocation, RoomType } from '@/integrations/api/rooms/rooms.types'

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
import {
  formatFormErrorMessage,
  isEnumValue,
  validateRequiredFields,
  type FormValidationResult,
} from '@/lib/form-validation'
import { Loader2, Plus, X } from 'lucide-react'
import { toast } from 'sonner'

interface RoomFormDialogProps {
  roomId: string | null
  isOpen: boolean
  onClose: () => void
}

export interface RoomFormData {
  code: string
  name: string
  location: RoomLocation
  type: RoomType
  capacity: number
}

const ROOM_FIELD_LABELS = {
  code: 'Room code',
  name: 'Room name',
  location: 'Room location',
  type: 'Room type',
  capacity: 'Capacity',
}

export function validateRoomFormData(formData: RoomFormData): FormValidationResult {
  const validation = validateRequiredFields([
    { value: formData.code, message: 'Room code is required.' },
    { value: formData.name, message: 'Room name is required.' },
  ])

  if (!isEnumValue(RoomLocation, formData.location)) {
    validation.issues.push('Room location is required.')
  }

  if (!isEnumValue(RoomType, formData.type)) {
    validation.issues.push('Room type is required.')
  }

  if (!Number.isInteger(formData.capacity) || formData.capacity < 1) {
    validation.issues.push('Capacity must be at least 1.')
  }

  return validation
}

export function RoomFormDialog({ roomId, isOpen, onClose }: RoomFormDialogProps) {
  const isEditing = !!roomId
  const { data: room, isPending: isLoadingRoom, fetchStatus } = useRoom(roomId || '')
  
  // Only show loading state when query is actually fetching, not when disabled
  const isActuallyLoadingRoom = isEditing && isLoadingRoom && fetchStatus === 'fetching'
  
  const createRoom = useCreateRoom()
  const updateRoom = useUpdateRoom()
  
  const [formData, setFormData] = useState<RoomFormData>({
    code: '',
    name: '',
    location: RoomLocation.B,
    type: RoomType.THEORY,
    capacity: 40,
  })

  const resetForm = () => {
    setFormData({
      code: '',
      name: '',
      location: RoomLocation.B,
      type: RoomType.THEORY,
      capacity: 40,
    })
  }

  const isSubmitting = createRoom.isPending || updateRoom.isPending || isActuallyLoadingRoom

  useEffect(() => {
    if (room) {
      setFormData({
        code: room.code,
        name: room.name,
        location: room.location,
        type: room.type,
        capacity: room.capacity,
      })
    }
  }, [room])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const validation = validateRoomFormData(formData)
    if (validation.issues.length > 0) {
      toast.error(validation.issues[0])
      return
    }
    
    try {
      if (isEditing && roomId) {
        await updateRoom.mutateAsync({ id: roomId, data: formData })
        toast.success('Room updated successfully')
      } else {
        await createRoom.mutateAsync(formData)
        toast.success('Room created successfully')
      }
      onClose()
      resetForm()
    } catch (error) {
      toast.error(formatFormErrorMessage(error, 'Failed to save room', ROOM_FIELD_LABELS))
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
          <SheetTitle>{isEditing ? 'Edit Room' : 'Add New Room'}</SheetTitle>
          <SheetDescription>
            {isEditing
              ? 'Update the room details below.'
              : 'Fill in the details to add a new room.'}
          </SheetDescription>
        </SheetHeader>
        
        <form onSubmit={handleSubmit} className="mx-4 space-y-4 pb-24">
          {/* Room Code and Name */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Room Code</Label>
              <Input
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                placeholder="e.g., CM-101"
                disabled={isSubmitting}
              />
            </div>
            
            <div className="space-y-2">
              <Label>Capacity</Label>
              <Input
                type="number"
                value={formData.capacity}
                onChange={(e) => setFormData({ ...formData, capacity: Number(e.target.value) })}
                min={1}
                placeholder="e.g., 40"
                disabled={isSubmitting}
              />
            </div>
          </div>
          
          {/* Room Name */}
          <div className="space-y-2">
            <Label>Room Name</Label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., Cendekia Merdeka 101"
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-2">
            <Label>Room Location</Label>
            <Select
              value={formData.location}
              onValueChange={(value: RoomLocation) => setFormData({ ...formData, location: value })}
              disabled={isSubmitting}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select campus location" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={RoomLocation.A}>Kampus A</SelectItem>
                <SelectItem value={RoomLocation.B}>Kampus B</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          {/* Room Type Select */}
          <div className="space-y-2">
            <Label>Room Type</Label>
            <Select
              value={formData.type}
              onValueChange={(value: RoomType) => setFormData({ ...formData, type: value })}
              disabled={isSubmitting}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select room type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={RoomType.THEORY}>Theory</SelectItem>
                <SelectItem value={RoomType.LAB_MULTIMEDIA}>Lab Multimedia</SelectItem>
              </SelectContent>
            </Select>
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
              {isEditing ? 'Update Room' : 'Add Room'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
