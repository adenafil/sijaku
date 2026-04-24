import { useState, useMemo, useEffect } from 'react'
import { Plus, Search, Building2, Users, Pencil, Trash2, Upload, Download, Loader2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'

import { DashboardHeader } from '@/components/dashboard-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { DataTable, type DataTableColumn } from '@/components/ui/data-table'
import { ExcelImportDialog } from '@/components/excel-import-dialog'
import { RoomFormDialog, RoomDeleteDialog } from '@/components/rooms/index'
import {
  ROOM_REQUIRED_FIELDS,
  ROOMS_IMPORT_DIALOG_DESCRIPTION,
} from '@/components/rooms-import-export'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  useRooms,
  useBulkDeleteRoom,
  useDeleteRoom,
  useExportRooms,
} from '@/integrations/api/rooms'
import { useImportRooms, useDownloadTemplate } from '@/integrations/api/import'
import type { BulkDeleteResult, Room as ApiRoom } from '@/integrations/api/rooms'
import { toast } from 'sonner'
import { getBulkDeleteSummary } from '@/components/ui/data-table.helpers'

interface RoomDisplay {
  id: string
  code: string
  name: string
  type: 'theory' | 'lab_multimedia'
  capacity: number
  isActive: boolean
}

function mapApiRoomToDisplay(apiRoom: ApiRoom): RoomDisplay {
  return {
    id: apiRoom.id,
    code: apiRoom.code,
    name: apiRoom.name,
    type: apiRoom.type.toLowerCase() as 'theory' | 'lab_multimedia',
    capacity: apiRoom.capacity,
    isActive: apiRoom.isActive,
  }
}

const getRoomTypeColor = (type: string) => {
  switch (type) {
    case 'theory':
      return 'bg-chart-1/10 text-chart-1 border-chart-1/30'
    case 'lab_multimedia':
      return 'bg-chart-2/10 text-chart-2 border-chart-2/30'
    default:
      return 'bg-muted text-muted-foreground border-muted'
  }
}

const getRoomTypeLabel = (type: string) => {
  switch (type) {
    case 'theory':
      return 'Theory'
    case 'lab_multimedia':
      return 'Lab Multimedia'
    default:
      return type
  }
}

export default function RoomsPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false)
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null)
  const [deletingRoom, setDeletingRoom] = useState<RoomDisplay | null>(null)

  const { data: response, isPending, isFetching, isError, error } = useRooms({
    page: currentPage,
    limit: pageSize,
    search: debouncedSearchQuery || undefined,
  })
  const deleteRoom = useDeleteRoom()
  const bulkDeleteRoom = useBulkDeleteRoom()
  const exportRooms = useExportRooms()
  const importRooms = useImportRooms()
  const downloadTemplate = useDownloadTemplate()

  const rooms = useMemo(() => {
    return response?.data?.map(mapApiRoomToDisplay) || []
  }, [response])

  const paginationMeta = response?.meta
  const isInitialLoading = isPending && !response
  const isUpdatingList = isFetching && !isInitialLoading
  const isSearchSettling = searchQuery !== debouncedSearchQuery
  const isSearchBusy = isSearchSettling || isUpdatingList

  // Debounce search query to avoid API calls on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery)
      setCurrentPage(1)
    }, 500)
    return () => clearTimeout(timer)
  }, [searchQuery])

  // Error handling
  if (isError) {
    toast.error(error?.message || 'Failed to load rooms')
  }

  const roomColumns: DataTableColumn<RoomDisplay>[] = [
    {
      key: 'code',
      header: 'Code',
      cell: (room) => (
        <Badge
          variant="outline"
          className="font-mono font-semibold text-primary border-primary/30 bg-primary/5"
        >
          {room.code}
        </Badge>
      ),
    },
    {
      key: 'name',
      header: 'Name',
      cell: (room) => (
        <div>
          <div className="font-medium text-foreground">{room.name}</div>
          {!room.isActive && (
            <Badge variant="outline" className="text-xs mt-1 bg-muted text-muted-foreground">
              Inactive
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      cell: (room) => (
        <Badge
          variant="outline"
          className={`capitalize font-medium ${getRoomTypeColor(room.type)}`}
        >
          {getRoomTypeLabel(room.type)}
        </Badge>
      ),
    },
    {
      key: 'capacity',
      header: 'Capacity',
      cell: (room) => (
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-muted">
            <Users className="size-3.5 text-muted-foreground" />
          </div>
          <span className="font-medium">{room.capacity}</span>
          <span className="text-muted-foreground text-sm">seats</span>
        </div>
      ),
    },
  ]

  const handleAdd = () => {
    setEditingRoomId(null)
    setIsFormOpen(true)
  }

  const handleEdit = (room: RoomDisplay) => {
    setEditingRoomId(room.id)
    setIsFormOpen(true)
  }

  const handleDelete = (room: RoomDisplay) => {
    setDeletingRoom(room)
  }

  const handleConfirmDelete = async () => {
    if (!deletingRoom) return
    
    try {
      await deleteRoom.mutateAsync(deletingRoom.id)
      toast.success('Room deleted successfully')
      setDeletingRoom(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete room')
    }
  }

  const handleBulkDelete = async (ids: string[]): Promise<BulkDeleteResult> => {
    try {
      const result = await bulkDeleteRoom.mutateAsync(ids)
      toast.success(getBulkDeleteSummary(result, 'rooms'))
      return result
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete rooms')
      throw error
    }
  }

  const handleExport = async () => {
    try {
      const result = await exportRooms.mutateAsync()
      const byteCharacters = atob(result.data)
      const byteNumbers = new Array(byteCharacters.length)
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i)
      }
      const byteArray = new Uint8Array(byteNumbers)
      const blob = new Blob([byteArray], { type: result.contentType })
      
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `rooms_${new Date().toISOString().split('T')[0]}.xlsx`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      toast.success('Rooms exported successfully')
    } catch (error) {
      toast.error('Failed to export rooms')
    }
  }

  const handleImport = async (file: File, overwrite: boolean) => {
    try {
      await importRooms.mutateAsync({ 
        file, 
        options: { overwrite: overwrite } 
      })
      toast.success('Rooms imported successfully')
      setIsImportDialogOpen(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to import rooms')
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const result = await downloadTemplate.mutateAsync('rooms')
      const byteCharacters = atob(result.data)
      const byteNumbers = new Array(byteCharacters.length)
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i)
      }
      const byteArray = new Uint8Array(byteNumbers)
      const blob = new Blob([byteArray], { type: result.contentType })
      
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = result.filename
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      toast.success('Template downloaded successfully')
    } catch (error) {
      toast.error('Failed to download template')
    }
  }

  return (
    <>
      <DashboardHeader
        title="Rooms"
        description="Manage classrooms and facilities"
      />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-chart-3/10 border border-chart-3/20">
                <Building2 className="h-5 w-5 text-chart-3" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">Classrooms & Facilities</h2>
                <p className="text-sm text-muted-foreground">
                  {isInitialLoading ? 'Loading...' : `${paginationMeta?.total || 0} rooms available`}
                </p>
              </div>
            </div>
            
            <div className="flex gap-2">
              <Button 
                variant="outline"
                onClick={() => setIsImportDialogOpen(true)}
                className="border-chart-2/30 text-chart-2"
                disabled={isInitialLoading}
              >
                <Upload className="mr-2 h-4 w-4" />
                Import
              </Button>
              <Button 
                variant="outline"
                onClick={handleExport}
                className="border-chart-4/30 text-chart-4"
                disabled={isInitialLoading || exportRooms.isPending}
              >
                {exportRooms.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                Export
              </Button>
              <Button 
                onClick={handleAdd}
                className="bg-gradient-to-r from-chart-3 to-chart-3/90 hover:opacity-90 shadow-lg shadow-chart-3/20"
                disabled={isInitialLoading}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Room
              </Button>
            </div>
          </div>

          {/* Main Card */}
          <Card className="border-border/60 shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <CardTitle className="text-lg">All Rooms</CardTitle>
                <div className="relative max-w-sm">
                  {isSearchBusy ? (
                    <Loader2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                  ) : (
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  )}
                  <Input
                    type="search"
                    placeholder="Search rooms..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 bg-secondary/50 border-border/60 focus:bg-background"
                  />
                </div>
              </div>
            </CardHeader>
            
            <CardContent className="pt-0">
              {isInitialLoading ? (
                <TableSkeleton columns={5} rows={8} />
              ) : (
                <>
                  <div aria-busy={isUpdatingList}>
                    <DataTable
                      data={rooms}
                      columns={roomColumns}
                      onDeleteItems={handleBulkDelete}
                      defaultRowsPerPage={pageSize}
                      rowActions={(room) => (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(room)}
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            disabled={deleteRoom.isPending}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(room)}
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            disabled={deleteRoom.isPending || bulkDeleteRoom.isPending}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    />
                  </div>
                  
                  {/* Server-side Pagination Controls */}
                  {paginationMeta && (
                    <div className="flex items-center justify-between mt-4 px-2">
                      <div className="text-sm text-muted-foreground">
                        Showing {Math.min((currentPage - 1) * pageSize + 1, paginationMeta.total)}-{Math.min(currentPage * pageSize, paginationMeta.total)} of {paginationMeta.total} rooms
                      </div>
                      
                      <div className="flex items-center gap-2">
                        {/* Page Size Selector */}
                        <Select
                          value={String(pageSize)}
                          onValueChange={(value) => {
                            setPageSize(Number(value))
                            setCurrentPage(1)
                          }}
                        >
                          <SelectTrigger className="w-[120px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="10">10/page</SelectItem>
                            <SelectItem value="25">25/page</SelectItem>
                            <SelectItem value="50">50/page</SelectItem>
                            <SelectItem value="100">100/page</SelectItem>
                          </SelectContent>
                        </Select>
                        
                        {/* Pagination Buttons */}
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => setCurrentPage(1)}
                            disabled={!paginationMeta.hasPrevPage || isUpdatingList}
                          >
                            <ChevronsLeft className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => setCurrentPage(currentPage - 1)}
                            disabled={!paginationMeta.hasPrevPage || isUpdatingList}
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </Button>
                          
                          <span className="px-3 py-2 text-sm">
                            Page {currentPage} of {paginationMeta.totalPages}
                          </span>
                          
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => setCurrentPage(currentPage + 1)}
                            disabled={!paginationMeta.hasNextPage || isUpdatingList}
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => setCurrentPage(paginationMeta.totalPages)}
                            disabled={!paginationMeta.hasNextPage || isUpdatingList}
                          >
                            <ChevronsRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Room Form Dialog */}
      <RoomFormDialog
        roomId={editingRoomId}
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false)
          setEditingRoomId(null)
        }}
      />

      {/* Delete Confirmation Dialog */}
      <RoomDeleteDialog
        isOpen={!!deletingRoom}
        onClose={() => setDeletingRoom(null)}
        onConfirm={handleConfirmDelete}
        roomName={deletingRoom?.name || ''}
        isDeleting={deleteRoom.isPending}
      />

      {/* Import Excel Dialog */}
      <ExcelImportDialog
        isOpen={isImportDialogOpen}
        onOpenChange={setIsImportDialogOpen}
        title="Import Rooms from Excel"
        description={ROOMS_IMPORT_DIALOG_DESCRIPTION}
        requiredFields={ROOM_REQUIRED_FIELDS}
        sheetName="Rooms"
        onImport={handleImport}
        onDownloadTemplate={handleDownloadTemplate}
        isLoading={importRooms.isPending}
      />
    </>
  )
}
