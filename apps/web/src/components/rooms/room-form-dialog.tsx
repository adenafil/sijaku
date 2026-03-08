import { useEffect, useState } from 'react'
import {
  useRoom,
  useCreateRoom,
  useUpdateRoom,
} from '@/integrations/api/rooms'
import { RoomType } from '@/integrations/api/rooms/rooms.types'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

interface RoomFormDialogProps {
  roomId: string | null
  isOpen: boolean
  onClose: () => void
}

interface FormData {
  code: string
  name: string
  type: RoomType
  capacity: number
  isActive: boolean
}

export function RoomFormDialog({ roomId, isOpen, onClose }: RoomFormDialogProps) {
  const isEditing = !!roomId
  const { data: room, isPending: isLoadingRoom, fetchStatus } = useRoom(roomId || '')
  
  // Only show loading state when query is actually fetching, not when disabled
  const isActuallyLoadingRoom = isEditing && isLoadingRoom && fetchStatus === 'fetching'
  
  const createRoom = useCreateRoom()
  const updateRoom = useUpdateRoom()
  
  const [formData, setFormData] = useState<FormData>({
    code: '',
    name: '',
    type: RoomType.THEORY,
    capacity: 40,
    isActive: true,
  })

  const resetForm = () => {
    setFormData({
      code: '',
      name: '',
      type: RoomType.THEORY,
      capacity: 40,
      isActive: true,
    })
  }

  const isSubmitting = createRoom.isPending || updateRoom.isPending || isActuallyLoadingRoom

  useEffect(() => {
    if (room) {
      setFormData({
        code: room.code,
        name: room.name,
        type: room.type,
        capacity: room.capacity,
        isActive: room.isActive,
      })
    }
  }, [room])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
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
      toast.error(error instanceof Error ? error.message : 'Failed to save room')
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
            {isEditing ? 'Edit Room' : 'Add New Room'}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Room Code and Name */}
          <div className="grid grid-cols-2 gap-4">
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
          
          {/* Room Type Select */}
          <div className="space-y-2">
            <Label>Room Type</Label>
            <Select
              value={formData.type}
              onValueChange={(value: RoomType) => setFormData({ ...formData, type: value })}
              disabled={isSubmitting}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select room type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={RoomType.THEORY}>Theory</SelectItem>
                <SelectItem value={RoomType.LAB_MULTIMEDIA}>Lab Multimedia</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          {/* Active Status */}
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div className="space-y-0.5">
              <Label htmlFor="is-active" className="text-base">Active</Label>
              <p className="text-sm text-muted-foreground">
                Room is available for scheduling
              </p>
            </div>
            <Switch
              id="is-active"
              checked={formData.isActive}
              onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
              disabled={isSubmitting}
            />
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
