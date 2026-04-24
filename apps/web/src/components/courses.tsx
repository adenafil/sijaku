import { useState, useMemo, useEffect } from 'react'
import { Plus, Search, BookOpen, Pencil, Trash2, Upload, Download, Loader2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'

import { DashboardHeader } from '@/components/dashboard-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { DataTable, type DataTableColumn } from '@/components/ui/data-table'
import { ExcelImportDialog } from '@/components/excel-import-dialog'
import { CourseFormDialog, CourseDeleteDialog } from '@/components/courses/index'
import { courseRequiredFields } from '@/components/course-import-contract'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  useCourses,
  useBulkDeleteCourse,
  useDeleteCourse,
  useExportCourses,
} from '@/integrations/api/courses'
import { useImportCourses, useDownloadTemplate } from '@/integrations/api/import'
import type { BulkDeleteResult, Course as ApiCourse } from '@/integrations/api/courses'
import { toast } from 'sonner'
import { GraduationCap, Users } from 'lucide-react'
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
]

interface CourseDisplay {
  id: string
  kodeMatakuliah: string
  mataKuliah: string
  prodi: string
  kelas: string
  sks: number
  jenis: 'wajib' | 'pilihan'
  peserta: number
  classType: 'pagi' | 'sore'
  shouldOnTheLab: boolean
  lecturers: Array<{
    id: string
    lecturer: {
      id: string
      name: string
      code: string
    }
    lecturerType: 'PRIMARY_1' | 'PRIMARY_2' | 'EXTERNAL_1' | 'EXTERNAL_2'
  }>
}

function mapApiCourseToDisplay(apiCourse: ApiCourse): CourseDisplay {
  // Priority: API prodi > Static mapping > Unknown
  const prodiName = apiCourse.prodi?.name
    || STATIC_PROGRAM_STUDI.find(p => p.id === apiCourse.prodiId)?.name
    || 'Unknown'
  return {
    id: apiCourse.id,
    kodeMatakuliah: apiCourse.code,
    mataKuliah: apiCourse.name,
    prodi: prodiName,
    kelas: apiCourse.kelas,
    sks: apiCourse.sks,
    jenis: apiCourse.jenis.toLowerCase() as 'wajib' | 'pilihan',
    peserta: apiCourse.peserta,
    classType: apiCourse.classType.toLowerCase() as 'pagi' | 'sore',
    shouldOnTheLab: apiCourse.shouldOnTheLab,
    lecturers: apiCourse.lecturers || [],
  }
}

export default function CoursesPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false)
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null)
  const [deletingCourse, setDeletingCourse] = useState<CourseDisplay | null>(null)

  const { data: response, isPending, isFetching, isError, error } = useCourses({
    page: currentPage,
    limit: pageSize,
    search: debouncedSearchQuery || undefined,
  })
  const deleteCourse = useDeleteCourse()
  const bulkDeleteCourse = useBulkDeleteCourse()
  const exportCourses = useExportCourses()
  const importCourses = useImportCourses()
  const downloadTemplate = useDownloadTemplate()

  const courses = useMemo(() => {
    return response?.data?.map(mapApiCourseToDisplay) || []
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
    toast.error(error?.message || 'Failed to load courses')
  }

  const courseColumns: DataTableColumn<CourseDisplay>[] = [
    {
      key: 'kodeMatakuliah',
      header: 'Code',
      cell: (course) => (
        <Badge
          variant="outline"
          className="font-mono font-semibold text-primary border-primary/30 bg-primary/5"
        >
          {course.kodeMatakuliah}
        </Badge>
      ),
    },
    {
      key: 'mataKuliah',
      header: 'Course Name',
      cell: (course) => (
        <div>
          <div className="font-medium text-foreground">{course.mataKuliah}</div>
          <div className="flex gap-1 mt-1">
            {course.shouldOnTheLab && (
              <Badge variant="outline" className="text-xs bg-chart-2/10 text-chart-2 border-chart-2/30">
                Should be in the lab
              </Badge>
            )}
            <Badge variant="outline" className="text-xs capitalize">
              {course.jenis}
            </Badge>
          </div>
        </div>
      ),
    },
    {
      key: 'prodi',
      header: 'Program Studi',
      cell: (course) => <span className="text-sm text-muted-foreground">{course.prodi}</span>,
    },
    {
      key: 'kelas',
      header: 'Class',
      cell: (course) => (
        <div>
          <Badge variant="secondary" className="font-normal bg-secondary/60">
            {course.kelas}
          </Badge>
          <div className="text-xs text-muted-foreground mt-1 capitalize">
            {course.classType}
          </div>
        </div>
      ),
    },
    {
      key: 'sks',
      header: 'SKS',
      cell: (course) => (
        <div className="flex items-center gap-1">
          <GraduationCap className="size-3.5 text-muted-foreground" />
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-chart-2/10 text-chart-2">
            {course.sks} SKS
          </span>
        </div>
      ),
    },
    {
      key: 'peserta',
      header: 'Students',
      cell: (course) => (
        <div className="flex items-center gap-1">
          <Users className="size-3.5 text-muted-foreground" />
          <span className="text-sm">{course.peserta}</span>
        </div>
      ),
    },
    {
      key: 'lecturers',
      header: 'Lecturers',
      cell: (course) => {
        const lecturers = course.lecturers || []

        return (
          <div className="flex flex-wrap gap-1">
            {lecturers.length > 0 ? (
              lecturers.map((cl, idx) => (
                <Badge
                  key={idx}
                  variant="outline"
                  className="text-xs font-medium border-chart-2/30 text-chart-2 bg-chart-2/5"
                  title={`${cl.lecturer.code} - ${cl.lecturer.name} (${cl.lecturerType})`}
                >
                  {cl.lecturer.code}
                </Badge>
              ))
            ) : (
              <span className="text-sm text-muted-foreground italic">No lecturer</span>
            )}
          </div>
        )
      },
    },
  ]

  const handleAdd = () => {
    setEditingCourseId(null)
    setIsFormOpen(true)
  }

  const handleEdit = (course: CourseDisplay) => {
    setEditingCourseId(course.id)
    setIsFormOpen(true)
  }

  const handleDelete = (course: CourseDisplay) => {
    setDeletingCourse(course)
  }

  const handleConfirmDelete = async () => {
    if (!deletingCourse) return
    
    try {
      await deleteCourse.mutateAsync(deletingCourse.id)
      toast.success('Course deleted successfully')
      setDeletingCourse(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete course')
    }
  }

  const handleBulkDelete = async (ids: string[]): Promise<BulkDeleteResult> => {
    try {
      const result = await bulkDeleteCourse.mutateAsync(ids)
      toast.success(getBulkDeleteSummary(result, 'courses'))
      return result
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete courses')
      throw error
    }
  }

  const handleExport = async () => {
    try {
      const result = await exportCourses.mutateAsync()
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
      a.download = `courses-export-${new Date().toISOString().split('T')[0]}.xlsx`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      toast.success('Courses exported successfully')
    } catch (error) {
      toast.error('Failed to export courses')
    }
  }

  const handleImport = async (file: File, overwrite: boolean) => {
    try {
      await importCourses.mutateAsync({ 
        file, 
        options: { overwrite: overwrite } 
      })
      toast.success('Courses imported successfully')
      setIsImportDialogOpen(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to import courses')
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const result = await downloadTemplate.mutateAsync('courses')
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
        title="Courses"
        description="Manage course catalog"
      />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 border border-primary/20">
                <BookOpen className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">Course Catalog</h2>
                <p className="text-sm text-muted-foreground">
                  {isInitialLoading ? 'Loading...' : `${paginationMeta?.total || 0} courses available`}
                </p>
              </div>
            </div>
            
            <div className="flex gap-2">
              <Button 
                variant="outline"
                onClick={() => setIsImportDialogOpen(true)}
                className="border-primary/30 text-primary"
                disabled={isInitialLoading}
              >
                <Upload className="mr-2 h-4 w-4" />
                Import
              </Button>
              <Button 
                variant="outline"
                onClick={handleExport}
                className="border-chart-4/30 text-chart-4"
                disabled={isInitialLoading || exportCourses.isPending}
              >
                {exportCourses.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                Export
              </Button>
              <Button 
                onClick={handleAdd}
                className="bg-gradient-to-r from-primary to-primary/90 hover:opacity-90 shadow-lg shadow-primary/20"
                disabled={isInitialLoading}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Course
              </Button>
            </div>
          </div>

          {/* Main Card */}
          <Card className="border-border/60 shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <CardTitle className="text-lg">All Courses</CardTitle>
                <div className="relative max-w-sm">
                  {isSearchBusy ? (
                    <Loader2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                  ) : (
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  )}
                  <Input
                    type="search"
                    placeholder="Search courses..."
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
                      data={courses}
                      columns={courseColumns}
                      onDeleteItems={handleBulkDelete}
                      defaultRowsPerPage={pageSize}
                      rowActions={(course) => (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(course)}
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            disabled={deleteCourse.isPending}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(course)}
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            disabled={deleteCourse.isPending || bulkDeleteCourse.isPending}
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
                        Showing {Math.min((currentPage - 1) * pageSize + 1, paginationMeta.total)}-{Math.min(currentPage * pageSize, paginationMeta.total)} of {paginationMeta.total} courses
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
                          <SelectTrigger className="w-[120px] ">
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

      {/* Course Form Dialog */}
      <CourseFormDialog
        courseId={editingCourseId}
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false)
          setEditingCourseId(null)
        }}
      />

      {/* Delete Confirmation Dialog */}
      <CourseDeleteDialog
        isOpen={!!deletingCourse}
        onClose={() => setDeletingCourse(null)}
        onConfirm={handleConfirmDelete}
        courseName={deletingCourse?.mataKuliah || ''}
        isDeleting={deleteCourse.isPending}
      />

      {/* Import Excel Dialog */}
      
      <ExcelImportDialog
        isOpen={isImportDialogOpen}
        onOpenChange={setIsImportDialogOpen}
        title="Import Courses from Excel"
        description="Import course data from an Excel workbook (.xlsx/.xls). The operational file stays in Excel, but the column structure follows the official CSV-style example and template."
        requiredFields={courseRequiredFields}
        sheetName="Courses"
        onImport={handleImport}
        onDownloadTemplate={handleDownloadTemplate}
        isLoading={importCourses.isPending}
      />
    </>
  )
}
