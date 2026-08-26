import { useState, useMemo } from 'react'
import { Plus, Search, Building2, Users, Pencil, Trash2, Upload, Download, Loader2 } from 'lucide-react'

import { DashboardHeader } from '@/components/dashboard-header'
import { VersionEmptyState } from '@/components/version-empty-state'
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
  useRooms,
  useBulkDeleteRoom,
  useDeleteRoom,
  useExportRooms,
} from '@/integrations/api/rooms'
import { useImportRooms, useDownloadTemplate } from '@/integrations/api/import'
import { useGeneralSettings } from '@/integrations/api/settings'
import type { BulkDeleteResult, Room as ApiRoom } from '@/integrations/api/rooms'
import { toast } from 'sonner'
import { getBulkDeleteSummary } from '@/components/ui/data-table.helpers'
import { downloadBase64File } from '@/lib/download-file'
import { useDebouncedServerSearch } from '@/hooks/use-debounced-server-search'
import { ServerPaginationControls } from '@/components/data-management/server-pagination-controls'
import {
  getActiveSemesterLabel,
  getVersionEmptyStateCopy,
} from '@/lib/academic-version'

interface RoomDisplay {
  id: string
  code: string
  name: string
  location: 'A' | 'B'
  type: 'theory' | 'lab_multimedia'
  capacity: number
  isActive: boolean
}

function mapApiRoomToDisplay(apiRoom: ApiRoom): RoomDisplay {
  return {
    id: apiRoom.id,
    code: apiRoom.code,
    name: apiRoom.name,
    location: apiRoom.location,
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
  const {
    searchQuery,
    debouncedSearchQuery,
    currentPage,
    pageSize,
    isSearchSettling,
    setSearchQuery,
    setCurrentPage,
    setPageSize,
  } = useDebouncedServerSearch()
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false)
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null)
  const [deletingRoom, setDeletingRoom] = useState<RoomDisplay | null>(null)
  const { data: generalSettings } = useGeneralSettings()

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
  const isSearchBusy = isSearchSettling || isUpdatingList
  const hasRooms = rooms.length > 0
  const isFilteredEmpty = hasRooms === false && !!debouncedSearchQuery
  const emptyStateCopy = getVersionEmptyStateCopy('ruangan', generalSettings)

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
      className: 'hidden sm:table-cell',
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
      key: 'location',
      header: 'Location',
      className: 'hidden md:table-cell',
      cell: (room) => (
        <Badge variant="outline" className="font-medium">
          Kampus {room.location}
        </Badge>
      ),
    },
    {
      key: 'capacity',
      header: 'Capacity',
      className: 'hidden sm:table-cell',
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
      toast.success(getBulkDeleteSummary(result, 'rooms', ids.length))
      return result
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete rooms')
      throw error
    }
  }

  const handleExport = async () => {
    try {
      const result = await exportRooms.mutateAsync()
      downloadBase64File({
        ...result,
        filename: `rooms_${new Date().toISOString().split('T')[0]}.xlsx`,
      })
      toast.success('Rooms exported successfully')
    } catch (error) {
      toast.error('Failed to export rooms')
    }
  }

  const handleImport = async (file: File, overwrite: boolean) => {
    try {
      const result = await importRooms.mutateAsync({
        file,
        options: { overwrite },
      })

      if (result.stats.failed > 0) {
        toast.error(`Room import completed with ${result.stats.failed} failed rows`)
      } else if (result.stats.skipped > 0) {
        toast.warning(`Room import completed with ${result.stats.skipped} skipped rows`)
      } else {
        toast.success('Rooms imported successfully')
      }

      return result
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to import rooms')
      throw error
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const result = await downloadTemplate.mutateAsync('rooms')
      downloadBase64File(result)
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
      <main className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6">
          {/* Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-chart-3/10 border border-chart-3/20">
                <Building2 className="h-5 w-5 text-chart-3" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">Classrooms & Facilities</h2>
                <p className="text-sm text-muted-foreground">
                  {isInitialLoading
                    ? 'Loading...'
                    : `${paginationMeta?.total || 0} rooms available in ${getActiveSemesterLabel(generalSettings)}`}
                </p>
              </div>
            </div>

            <div className="flex max-w-full flex-wrap gap-2">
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
                <div className="relative w-full max-w-sm">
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
                <TableSkeleton columns={6} rows={8} />
              ) : !hasRooms && !isFilteredEmpty ? (
                <VersionEmptyState
                  icon={Building2}
                  title={emptyStateCopy.title}
                  description={emptyStateCopy.description}
                  semesterLabel={getActiveSemesterLabel(generalSettings)}
                  primaryActionLabel="Import rooms"
                  onPrimaryAction={() => setIsImportDialogOpen(true)}
                />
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

                  {paginationMeta && (
                    <ServerPaginationControls
                      meta={paginationMeta}
                      currentPage={currentPage}
                      pageSize={pageSize}
                      resourceLabel="rooms"
                      isUpdating={isUpdatingList}
                      onPageChange={setCurrentPage}
                      onPageSizeChange={setPageSize}
                    />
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
        exampleDownload={{
          href: '/example/rooms_2026-08-22.xlsx',
          filename: 'rooms-import-example.xlsx',
          description: 'Review room type, capacity, and location value examples.',
        }}
        isLoading={importRooms.isPending}
      />
    </>
  )
}
