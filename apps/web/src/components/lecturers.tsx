import { useState, useMemo, useEffect } from 'react'
import { Plus, Search, Users, Pencil, Trash2, Upload, Download, Loader2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Calendar, Clock } from 'lucide-react'

import { DashboardHeader } from '@/components/dashboard-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { DataTable, type DataTableColumn } from '@/components/ui/data-table'
import { ExcelImportDialog } from '@/components/excel-import-dialog'
import { LecturerFormDialog } from '@/components/lecturers/lecturer-form-dialog'
import { LecturerDeleteDialog } from '@/components/lecturers/lecturer-delete-dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  useLecturers,
  useBulkDeleteLecturer,
  useDeleteLecturer,
  useExportLecturers,
} from '@/integrations/api/lecturers'
import { useImportLecturers, useDownloadTemplate } from '@/integrations/api/import'
import type { BulkDeleteResult, Lecturer as ApiLecturer } from '@/integrations/api/lecturers'
import { toast } from 'sonner'
import { getBulkDeleteSummary } from '@/components/ui/data-table.helpers'

// Static Program Studi list for display
const STATIC_PROGRAM_STUDI = [
  { id: 'magister-manajemen', name: 'Magister Manajemen' },
  { id: 'akuntansi', name: 'Akuntansi' },
  { id: 'ekonomi-syariah', name: 'Ekonomi Syariah' },
  { id: 'manajemen', name: 'Manajemen' },
  { id: 'manajemen-rekayasa', name: 'Manajemen Rekayasa' },
  { id: 'teknik-kimia', name: 'Teknik Kimia' },
  { id: 'teknik-logistik', name: 'Teknik Logistik' },
  { id: 'teknologi-industri-pertanian', name: 'Teknologi Industri Pertanian' },
  { id: 'desain-komunikasi-visual', name: 'Desain Komunikasi Visual' },
  { id: 'informatika', name: 'Informatika' },
  { id: 'sistem-informasi', name: 'Sistem Informasi' },
  { id: 'luar-biasa', name: 'Luar Biasa' },
]

const lecturerRequiredFields = [
  { name: 'Prodi', description: 'Program Studi', example: 'Informatika' },
  { name: 'Code', description: 'Lecturer code', example: 'NGT' },
  { name: 'Name', description: 'Full name', example: 'Dr. Nama Lengkap' },
  { name: 'Prefered_Time', description: 'Preferred time slots', example: '07.30 - 17.00 Monday, 07.30 - 17.00 Tuesday' },
  { name: 'Research_Day', description: 'Research day', example: 'Friday' },
  { name: 'Transit_Time', description: 'Transit time in minutes', example: '15' },
  { name: 'Max_Daily_Periods', description: 'Max periods per day', example: '9' },
  { name: 'Prefered_Room', description: 'Preferred rooms (comma separated)', example: 'CM-206, CM-207, CM-Lab3' },
]

interface LecturerDisplay {
  id: string
  code: string
  name: string
  prodi: string
  nidn?: string | null
  transitTime: number
  maxDailyPeriods: number
  preferredRoom: string | null
  researchDays: Array<{
    id: string
    day: string
  }>
  preferredTimes: Array<{
    id: string
    day: string
    startSlot: number
    endSlot: number
  }>
  courses: Array<{
    id: string
    course: {
      id: string
      code: string
      name: string
    }
    lecturerType: string
  }>
}

function mapApiLecturerToDisplay(apiLecturer: ApiLecturer): LecturerDisplay {
  // Priority: API prodi > Static mapping > Unknown
  const prodiName = apiLecturer.prodi?.name
    || STATIC_PROGRAM_STUDI.find(p => p.id === apiLecturer.prodiId)?.name
    || 'Unknown'
  
  return {
    id: apiLecturer.id,
    code: apiLecturer.code,
    name: apiLecturer.name,
    prodi: prodiName,
    nidn: apiLecturer.nidn,
    transitTime: apiLecturer.transitTime,
    maxDailyPeriods: apiLecturer.maxDailyPeriods,
    preferredRoom: apiLecturer.preferredRoom,
    researchDays: apiLecturer.researchDays || [],
    preferredTimes: apiLecturer.preferredTimes || [],
    courses: apiLecturer.courses || [],
  }
}

export default function LecturersPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false)
  const [editingLecturerId, setEditingLecturerId] = useState<string | null>(null)
  const [deletingLecturer, setDeletingLecturer] = useState<LecturerDisplay | null>(null)

  const { data: response, isPending, isFetching, isError, error } = useLecturers({
    page: currentPage,
    limit: pageSize,
    search: debouncedSearchQuery || undefined,
  })
  const deleteLecturer = useDeleteLecturer()
  const bulkDeleteLecturer = useBulkDeleteLecturer()
  const exportLecturers = useExportLecturers()
  const importLecturers = useImportLecturers()
  const downloadTemplate = useDownloadTemplate()

  const lecturers = useMemo(() => {
    return response?.data?.map(mapApiLecturerToDisplay) || []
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
    toast.error(error?.message || 'Failed to load lecturers')
  }

  const lecturerColumns: DataTableColumn<LecturerDisplay>[] = [
    {
      key: 'code',
      header: 'Code',
      cell: (lecturer) => (
        <Badge
          variant="outline"
          className="font-mono font-semibold text-primary border-primary/30 bg-primary/5"
        >
          {lecturer.code}
        </Badge>
      ),
    },
    {
      key: 'name',
      header: 'Name',
      cell: (lecturer) => {
        const courseCount = lecturer.courses?.length || 0
        return (
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-chart-2/20 to-chart-2/10 text-chart-2 font-semibold text-sm border border-chart-2/20">
              {lecturer.name
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')}
            </div>
            <div>
              <div className="font-medium text-foreground">{lecturer.name}</div>
              {courseCount > 0 && (
                <div className="text-xs text-muted-foreground">
                  {courseCount} courses assigned
                </div>
              )}
            </div>
          </div>
        )
      },
    },
    {
      key: 'prodi',
      header: 'Program Studi',
      cell: (lecturer) => (
        <Badge variant="secondary" className="font-normal bg-secondary/60">
          {lecturer.prodi}
        </Badge>
      ),
    },
    {
      key: 'researchDays',
      header: 'Research Days',
      cell: (lecturer) => {
        const days = lecturer.researchDays || []
        return (
          <div className="flex flex-wrap gap-1">
            {days.length > 0 ? (
              days.slice(0, 2).map((rd, idx) => (
                <Badge
                  key={idx}
                  variant="outline"
                  className="text-xs font-medium border-chart-3/30 text-chart-3 bg-chart-3/5"
                >
                  {rd.day}
                </Badge>
              ))
            ) : (
              <span className="text-sm text-muted-foreground italic">-</span>
            )}
            {days.length > 2 && (
              <Badge variant="outline" className="text-xs">
                +{days.length - 2}
              </Badge>
            )}
          </div>
        )
      },
    },
    {
      key: 'maxDailyPeriods',
      header: 'Max Periods',
      cell: (lecturer) => (
        <div className="flex items-center gap-2">
          <Clock className="size-3.5 text-muted-foreground" />
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-chart-3/10 text-chart-3">
            {lecturer.maxDailyPeriods} periods/day
          </span>
        </div>
      ),
    },
    {
      key: 'transitTime',
      header: 'Transit',
      cell: (lecturer) => (
        <div className="flex items-center gap-2">
          <Calendar className="size-3.5 text-muted-foreground" />
          <span className="text-sm">{lecturer.transitTime} min</span>
        </div>
      ),
    },
  ]

  const handleAdd = () => {
    setEditingLecturerId(null)
    setIsFormOpen(true)
  }

  const handleEdit = (lecturer: LecturerDisplay) => {
    setEditingLecturerId(lecturer.id)
    setIsFormOpen(true)
  }

  const handleDelete = (lecturer: LecturerDisplay) => {
    setDeletingLecturer(lecturer)
  }

  const handleConfirmDelete = async () => {
    if (!deletingLecturer) return
    
    try {
      await deleteLecturer.mutateAsync(deletingLecturer.id)
      toast.success('Lecturer deleted successfully')
      setDeletingLecturer(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete lecturer')
    }
  }

  const handleBulkDelete = async (ids: string[]): Promise<BulkDeleteResult> => {
    try {
      const result = await bulkDeleteLecturer.mutateAsync(ids)
      toast.success(getBulkDeleteSummary(result, 'lecturers'))
      return result
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete lecturers')
      throw error
    }
  }

  const handleExport = async () => {
    try {
      const result = await exportLecturers.mutateAsync()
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
      a.download = `lecturers_${new Date().toISOString().split('T')[0]}.xlsx`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      toast.success('Lecturers exported successfully')
    } catch (error) {
      toast.error('Failed to export lecturers')
    }
  }

  const handleImport = async (file: File, overwrite: boolean) => {
    try {
      await importLecturers.mutateAsync({ 
        file, 
        options: { overwrite: overwrite } 
      })
      toast.success('Lecturers imported successfully')
      setIsImportDialogOpen(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to import lecturers')
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const result = await downloadTemplate.mutateAsync('lecturers')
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
        title="Lecturers"
        description="Manage faculty members"
      />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-chart-2/10 border border-chart-2/20">
                <Users className="h-5 w-5 text-chart-2" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">Faculty Members</h2>
                <p className="text-sm text-muted-foreground">
                  {isInitialLoading ? 'Loading...' : `${paginationMeta?.total || 0} lecturers registered`}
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
                disabled={isInitialLoading || exportLecturers.isPending}
              >
                {exportLecturers.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                Export
              </Button>
              <Button 
                onClick={handleAdd}
                className="bg-gradient-to-r from-chart-2 to-chart-2/90 hover:opacity-90 shadow-lg shadow-chart-2/20"
                disabled={isInitialLoading}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Lecturer
              </Button>
            </div>
          </div>

          {/* Main Card */}
          <Card className="border-border/60 shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <CardTitle className="text-lg">All Lecturers</CardTitle>
                <div className="relative max-w-sm">
                  {isSearchBusy ? (
                    <Loader2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                  ) : (
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  )}
                  <Input
                    type="search"
                    placeholder="Search lecturers..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 bg-secondary/50 border-border/60 focus:bg-background"
                  />
                </div>
              </div>
            </CardHeader>
            
            <CardContent className="pt-0">
              {isInitialLoading ? (
                <TableSkeleton columns={7} rows={8} />
              ) : (
                <>
                  <div aria-busy={isUpdatingList}>
                    <DataTable
                      data={lecturers}
                      columns={lecturerColumns}
                      onDeleteItems={handleBulkDelete}
                      defaultRowsPerPage={pageSize}
                      rowActions={(lecturer) => (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(lecturer)}
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            disabled={deleteLecturer.isPending}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(lecturer)}
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            disabled={deleteLecturer.isPending || bulkDeleteLecturer.isPending}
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
                        Showing {Math.min((currentPage - 1) * pageSize + 1, paginationMeta.total)}-{Math.min(currentPage * pageSize, paginationMeta.total)} of {paginationMeta.total} lecturers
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

      {/* Lecturer Form Dialog */}
      <LecturerFormDialog
        lecturerId={editingLecturerId}
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false)
          setEditingLecturerId(null)
        }}
      />

      {/* Delete Confirmation Dialog */}
      <LecturerDeleteDialog
        isOpen={!!deletingLecturer}
        onClose={() => setDeletingLecturer(null)}
        onConfirm={handleConfirmDelete}
        lecturerName={deletingLecturer?.name || ''}
        isDeleting={deleteLecturer.isPending}
      />

      {/* Import Excel Dialog */}
      <ExcelImportDialog
        isOpen={isImportDialogOpen}
        onOpenChange={setIsImportDialogOpen}
        title="Import Lecturers from Excel"
        description="Import lecturer data using an Excel file (.xlsx or .xls). Upload remains Excel-based, but the column structure must follow the official dosen template contract."
        requiredFields={lecturerRequiredFields}
        sheetName="Lecturers"
        onImport={handleImport}
        onDownloadTemplate={handleDownloadTemplate}
        isLoading={importLecturers.isPending}
      />
    </>
  )
}
