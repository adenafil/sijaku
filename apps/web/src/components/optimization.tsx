'use client'

import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  Play,
  Pause,
  Trash2,
  Eye,
  Calendar,
  BarChart3,
  FileText,
  MoreHorizontal,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  AlertCircle,
  Edit3,
  Sparkles,
  Settings2,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Flame,
  ListX,
  Zap,
  Activity,
  Users,
  MapPin,
  Download,
} from 'lucide-react'
import { DashboardHeader } from '@/components/dashboard-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Checkbox } from '@/components/ui/checkbox'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetFooter,
  SheetClose,
} from '@/components/ui/sheet'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DEFAULT_SA_CONFIG,
  DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES,
  buildOptimizationParamsPayload,
  type SAConfig,
} from '@/lib/optimization-types'
import {
  AlgorithmType,
  OptimizationStatus,
  type OptimizationResult,
} from '@/integrations/api/optimization/optimization.types'
import {
  useOptimizationsWS,
  useOptimizationWS,
  useOptimizationProgressWS,
  useRunOptimizationWS,
  useDeleteOptimizationWS,
  useOptimizationWebSocket,
} from '@/integrations/api/optimization/optimization-websocket.hooks'
import { useExportOptimizationTimetablePdf } from '@/integrations/api/optimization/optimization.hooks'
import { ActiveOptimizationCard } from '@/components/optimization/active-optimization-card'

interface OptimizationListItem {
  id: string
  name: string
  createdAt: string | Date
  status: OptimizationStatus
  progress?: number
  currentCost?: number
  finalCost?: number
  bestCost?: number
  iteration?: number
  maxIterations?: number
  hardViolations?: number
  softViolations?: number
}

export default function OptimizationPage() {
  const [config, setConfig] = useState<SAConfig>(DEFAULT_SA_CONFIG)
  const [expandedSections, setExpandedSections] = useState({
    core: true,
    reheating: false,
    tabu: true,
    intensification: false,
  })
  const [isStartSheetOpen, setIsStartSheetOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [itemToDelete, setItemToDelete] = useState<string | null>(null)
  const [renameDialogOpen, setRenameDialogOpen] = useState(false)
  const [itemToRename, setItemToRename] = useState<{
    id: string
    name: string
  } | null>(null)
  const [newName, setNewName] = useState('')
  const [activeOptimizationId, setActiveOptimizationId] = useState<
    string | null
  >(null)
  const [isStartingOptimization, setIsStartingOptimization] = useState(false)
  const [downloadingTimetablePdfId, setDownloadingTimetablePdfId] = useState<
    string | null
  >(null)
  const navigate = useNavigate()

  // Pagination state
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Track which optimization IDs have already shown completion toast
  const shownToastsRef = useRef<Set<string>>(new Set())

  // WebSocket hooks for real-time updates
  const { data: paginatedOptimizations, isLoading: isLoadingOptimizations } =
    useOptimizationsWS({ page, pageSize })
  const { runOptimization, cancelOptimization } = useRunOptimizationWS()
  const deleteOptimizationMutation = useDeleteOptimizationWS()
  const exportTimetablePdfMutation = useExportOptimizationTimetablePdf()

  // Initialize WebSocket connection
  useOptimizationWebSocket()

  const { data: activeOptimizationData } = useOptimizationWS(
    activeOptimizationId || '',
  )
  const { data: progressData } = useOptimizationProgressWS(
    activeOptimizationId || '',
    !!activeOptimizationId,
  )

  // Auto-detect active optimization from the list
  useEffect(() => {
    const optimizations = paginatedOptimizations?.data
    if (!optimizations || optimizations.length === 0) return

    // Find the most recent running optimization
    const runningOptimization = optimizations
      .filter(
        (opt) =>
          opt.status === OptimizationStatus.RUNNING ||
          opt.status === OptimizationStatus.PENDING,
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )[0]

    if (
      runningOptimization &&
      runningOptimization.id !== activeOptimizationId
    ) {
      console.log(
        '[Optimization] Auto-detected active optimization:',
        runningOptimization.id,
      )

      setActiveOptimizationId(runningOptimization.id)
    }
  }, [paginatedOptimizations, activeOptimizationId])

  // Stop polling when optimization reaches terminal state
  useEffect(() => {
    if (activeOptimizationData && activeOptimizationId) {
      const terminalStatuses = [
        OptimizationStatus.COMPLETED,
        OptimizationStatus.FAILED,
        OptimizationStatus.CANCELLED,
      ]
      if (terminalStatuses.includes(activeOptimizationData.status)) {
        console.log(
          `[Optimization] Terminal status detected: ${activeOptimizationData.status}, clearing active ID`,
        )
        setActiveOptimizationId(null)

        // Only show toast if we haven't shown it for this optimization ID yet
        if (!shownToastsRef.current.has(activeOptimizationId)) {
          shownToastsRef.current.add(activeOptimizationId)
          toast.success(
            `Optimization ${activeOptimizationData.status.toLowerCase()}`,
          )
        }
      }
    }
  }, [activeOptimizationData, activeOptimizationId])

  const isRunning = !!activeOptimizationId

  const updateConfig = <K extends keyof SAConfig>(
    key: K,
    value: SAConfig[K],
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }))
  }

  const updateMaxIterations = (value: number) => {
    if (!Number.isFinite(value)) return
    const rounded = Math.round(value)
    const clamped = Math.max(1_000, Math.min(1_000_000, rounded))
    updateConfig('maxIterations', clamped)
  }

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }))
  }

  const toggleTargetedOperator = (operatorName: string, enabled: boolean) => {
    setConfig((prev) => {
      const nextOperators = new Set(prev.intensificationTargetedOperatorNames)
      if (enabled) {
        nextOperators.add(operatorName)
      } else {
        nextOperators.delete(operatorName)
      }

      return {
        ...prev,
        intensificationTargetedOperatorNames: Array.from(nextOperators),
      }
    })
  }

  const handleStartOptimization = async () => {
    if (isStartingOptimization) return

    setIsStartingOptimization(true)

    try {
      const result = await runOptimization({
        name: `Optimization ${new Date().toLocaleDateString('id-ID')} - ${paginatedOptimizations?.meta?.totalItems ? paginatedOptimizations.meta.totalItems + 1 : 1}`,
        algorithmType: AlgorithmType.HYBRID,
        parameters: buildOptimizationParamsPayload(config),
        clearExisting: true,
      })

      const optimizationId = result?.id ?? result?.optimization?.id

      setIsStartSheetOpen(false)
      toast.success('Optimization started successfully!')

      if (optimizationId) {
        setActiveOptimizationId(optimizationId)
        await navigate({
          to: '/optimization/monitor/$id',
          params: { id: optimizationId },
        })
      }
    } catch (error) {
      console.error('Failed to start optimization:', error)
      toast.error('Failed to start optimization. Please try again.')
    } finally {
      setIsStartingOptimization(false)
    }
  }

  const handleStopOptimization = async (id: string) => {
    try {
      await cancelOptimization(id)
      if (activeOptimizationId === id) {
        setActiveOptimizationId(null)
      }
      toast.info('Optimization stopped')
    } catch (error) {
      toast.error('Failed to stop optimization')
    }
  }

  const handleDelete = async () => {
    if (!itemToDelete) return
    try {
      await deleteOptimizationMutation.mutateAsync(itemToDelete)
      if (activeOptimizationId === itemToDelete) {
        setActiveOptimizationId(null)
      }
      toast.success('Optimization deleted successfully')
    } catch (error) {
      toast.error('Failed to delete optimization')
    } finally {
      setDeleteDialogOpen(false)
      setItemToDelete(null)
    }
  }

  const handleRename = async () => {
    if (!itemToRename || !newName.trim()) return
    // TODO: Implement rename API call
    toast.success(`Renamed to "${newName}"`)
    setRenameDialogOpen(false)
    setItemToRename(null)
    setNewName('')
  }

  const openRenameDialog = (id: string, name: string) => {
    setItemToRename({ id, name })
    setNewName(name)
    setRenameDialogOpen(true)
  }

  const handleDownloadTimetablePdf = async (
    item: OptimizationListItem,
    variant: 'color' | 'plain' = 'color',
    basis: 'class' | 'lecturer' = 'class',
  ) => {
    if (item.status !== OptimizationStatus.COMPLETED) return
    if (downloadingTimetablePdfId === item.id) return

    setDownloadingTimetablePdfId(item.id)

    try {
      const result = await exportTimetablePdfMutation.mutateAsync({
        id: item.id,
        variant,
        basis,
      })
      const byteCharacters = atob(result.data)
      const byteNumbers = new Array(byteCharacters.length)

      for (let index = 0; index < byteCharacters.length; index++) {
        byteNumbers[index] = byteCharacters.charCodeAt(index)
      }

      const byteArray = new Uint8Array(byteNumbers)
      const blob = new Blob([byteArray], { type: result.contentType })
      const url = window.URL.createObjectURL(blob)
      const anchor = document.createElement('a')

      anchor.href = url
      anchor.download =
        result.filename ||
        basis === 'lecturer'
          ? `timetable-${item.id}-${new Date().toISOString().split('T')[0]}-lecturer.pdf`
          : `timetable-${item.id}-${new Date().toISOString().split('T')[0]}.pdf`
      document.body.appendChild(anchor)
      anchor.click()
      document.body.removeChild(anchor)
      window.URL.revokeObjectURL(url)

      toast.success(
        basis === 'lecturer'
          ? 'Timetable PDF by lecturer downloaded successfully'
          : 'Timetable PDF downloaded successfully',
      )
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Failed to download timetable PDF',
      )
    } finally {
      setDownloadingTimetablePdfId(null)
    }
  }

  const getStatusBadge = (status: OptimizationStatus) => {
    switch (status) {
      case OptimizationStatus.COMPLETED:
        return (
          <Badge
            variant="outline"
            className="border-green-500/50 bg-green-500/10 text-green-600 dark:text-green-400"
          >
            <CheckCircle2 className="mr-1 size-3" />
            Completed
          </Badge>
        )
      case OptimizationStatus.RUNNING:
        return (
          <Badge
            variant="outline"
            className="border-blue-500/50 bg-blue-500/10 text-blue-600 dark:text-blue-400 animate-pulse"
          >
            <Loader2 className="mr-1 size-3 animate-spin" />
            Running
          </Badge>
        )
      case OptimizationStatus.PENDING:
        return (
          <Badge
            variant="outline"
            className="border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-400"
          >
            <Clock className="mr-1 size-3" />
            Pending
          </Badge>
        )
      case OptimizationStatus.FAILED:
        return (
          <Badge
            variant="outline"
            className="border-red-500/50 bg-red-500/10 text-red-600 dark:text-red-400"
          >
            <XCircle className="mr-1 size-3" />
            Failed
          </Badge>
        )
      case OptimizationStatus.CANCELLED:
        return (
          <Badge
            variant="outline"
            className="border-gray-500/50 bg-gray-500/10 text-gray-600 dark:text-gray-400"
          >
            <AlertCircle className="mr-1 size-3" />
            Cancelled
          </Badge>
        )
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const formatDate = (dateString: string | Date) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const transformToListItems = (
    opts: OptimizationResult[],
  ): OptimizationListItem[] => {
    return opts.map((opt) => ({
      id: opt.id,
      name: opt.name ?? 'Untitled Optimization',
      createdAt: opt.createdAt,
      status: opt.status,
      progress:
        (opt as OptimizationListItem).iteration &&
        (opt as OptimizationListItem).maxIterations
          ? Math.min(
              (((opt as OptimizationListItem).iteration ?? 0) /
                ((opt as OptimizationListItem).maxIterations ?? 1)) *
                100,
              100,
            )
          : 0,
      currentCost: (opt as OptimizationListItem).currentCost,
      finalCost: opt.finalCost,
      bestCost: opt.bestCost ?? opt.finalCost,
      iteration: (opt as OptimizationListItem).iteration,
      maxIterations: (opt as OptimizationListItem).maxIterations,
      hardViolations: (opt as OptimizationListItem).hardViolations,
      softViolations: (opt as OptimizationListItem).softViolations,
    }))
  }

  const listItems = paginatedOptimizations?.data
    ? transformToListItems(paginatedOptimizations.data)
    : []

  return (
    <>
      <DashboardHeader
        title="Optimization"
        description="Manage and monitor SA + Tabu Search optimization jobs"
      />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 border border-primary/20">
                <Sparkles className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">
                  Optimization Jobs
                </h2>
                <p className="text-sm text-muted-foreground">
                  {paginatedOptimizations?.meta?.totalItems || 0} job
                  {paginatedOptimizations?.meta?.totalItems !== 1
                    ? 's'
                    : ''}{' '}
                  total
                </p>
              </div>
            </div>

            <Sheet open={isStartSheetOpen} onOpenChange={setIsStartSheetOpen}>
              <SheetTrigger asChild>
                <Button className="bg-gradient-to-r from-primary to-primary/90 shadow-lg shadow-primary/20">
                  <Play className="mr-2 size-4" />
                  Create Optimization
                </Button>
              </SheetTrigger>
              <SheetContent
                side="right"
                className="w-full overflow-y-auto sm:max-w-xl"
              >
                <SheetHeader className="pb-4">
                  <SheetTitle className="flex items-center gap-2">
                    <Settings2 className="size-5" />
                    SA + Tabu Search Configuration
                  </SheetTitle>
                  <SheetDescription>
                    Configure parameters for the hybrid optimization algorithm
                  </SheetDescription>
                </SheetHeader>

                <div className="mx-4 space-y-6 pb-24">
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                    <p className="text-sm font-medium">Quick Setup</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Core and Tabu sections are essential. Reheating and
                      Intensification are optional tuning knobs.
                    </p>
                  </div>

                  {/* Core SA Parameters */}
                  <Collapsible
                    open={expandedSections.core}
                    onOpenChange={() => toggleSection('core')}
                  >
                    <CollapsibleTrigger className="flex w-full items-center justify-between rounded-xl border border-border/60 bg-muted/40 px-4 py-3 text-sm font-medium transition-colors hover:bg-muted">
                      <span className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-chart-4/10">
                          <Flame className="size-4 text-chart-4" />
                        </div>
                        Core SA Parameters
                      </span>
                      {expandedSections.core ? (
                        <ChevronUp className="size-4" />
                      ) : (
                        <ChevronDown className="size-4" />
                      )}
                    </CollapsibleTrigger>

                    <CollapsibleContent className="space-y-4 pt-4">
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label className="text-xs font-medium">
                            Initial Temperature
                          </Label>
                          <Input
                            type="number"
                            value={config.initialTemperature}
                            onChange={(e) =>
                              updateConfig(
                                'initialTemperature',
                                Number(e.target.value),
                              )
                            }
                            className="h-9 bg-secondary/30 border-border/60"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-xs font-medium">
                            Min Temperature
                          </Label>
                          <Input
                            type="number"
                            value={config.minTemperature}
                            onChange={(e) =>
                              updateConfig(
                                'minTemperature',
                                Number(e.target.value),
                              )
                            }
                            className="h-9 bg-secondary/30 border-border/60"
                            step="0.0000001"
                          />
                        </div>

                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-medium">
                              Cooling Rate
                            </Label>
                            <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
                              {config.coolingRate}
                            </span>
                          </div>
                          <Slider
                            value={[config.coolingRate * 10000]}
                            onValueChange={([v]) =>
                              updateConfig('coolingRate', v / 10000)
                            }
                            min={9900}
                            max={9999}
                            step={1}
                          />
                        </div>

                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-medium">
                              Max Iterations
                            </Label>
                            <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
                              {config.maxIterations.toLocaleString()}
                            </span>
                          </div>
                          <Slider
                            value={[config.maxIterations]}
                            onValueChange={([v]) => updateMaxIterations(v)}
                            min={1000}
                            max={1_000_000}
                            step={1000}
                          />
                          <Input
                            type="number"
                            value={config.maxIterations}
                            onChange={(e) =>
                              updateMaxIterations(Number(e.target.value))
                            }
                            min={1_000}
                            max={1_000_000}
                            step={1000}
                            className="h-9 bg-secondary/30 border-border/60"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-xs font-medium">
                            Hard Constraint Weight
                          </Label>
                          <Input
                            type="number"
                            value={config.hardConstraintWeight}
                            onChange={(e) =>
                              updateConfig(
                                'hardConstraintWeight',
                                Number(e.target.value),
                              )
                            }
                            className="h-9 bg-secondary/30 border-border/60"
                          />
                        </div>
                      </div>
                    </CollapsibleContent>
                  </Collapsible>

                  <Separator />

                  {/* Reheating Configuration */}
                  <Collapsible
                    open={expandedSections.reheating}
                    onOpenChange={() => toggleSection('reheating')}
                  >
                    <CollapsibleTrigger className="flex w-full items-center justify-between rounded-xl border border-border/60 bg-muted/40 px-4 py-3 text-sm font-medium transition-colors hover:bg-muted">
                      <span className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-amber-500/10">
                          <Zap className="size-4 text-amber-600 dark:text-amber-400" />
                        </div>
                        Reheating
                      </span>
                      {expandedSections.reheating ? (
                        <ChevronUp className="size-4" />
                      ) : (
                        <ChevronDown className="size-4" />
                      )}
                    </CollapsibleTrigger>

                    <CollapsibleContent className="space-y-4 pt-4">
                      <div className="space-y-4">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-medium">
                              Reheating Threshold
                            </Label>
                            <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
                              {config.reheatingThreshold}
                            </span>
                          </div>
                          <Slider
                            value={[config.reheatingThreshold]}
                            onValueChange={([v]) =>
                              updateConfig('reheatingThreshold', v)
                            }
                            min={100}
                            max={2000}
                            step={50}
                          />
                        </div>

                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-medium">
                              Reheating Factor
                            </Label>
                            <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
                              {config.reheatingFactor}
                            </span>
                          </div>
                          <Slider
                            value={[config.reheatingFactor]}
                            onValueChange={([v]) =>
                              updateConfig('reheatingFactor', v)
                            }
                            min={10}
                            max={500}
                            step={10}
                          />
                        </div>

                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-medium">
                              Max Reheats
                            </Label>
                            <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
                              {config.maxReheats}
                            </span>
                          </div>
                          <Slider
                            value={[config.maxReheats]}
                            onValueChange={([v]) =>
                              updateConfig('maxReheats', v)
                            }
                            min={1}
                            max={20}
                            step={1}
                          />
                        </div>
                      </div>
                    </CollapsibleContent>
                  </Collapsible>

                  <Separator />

                  {/* Tabu Search Configuration */}
                  <Collapsible
                    open={expandedSections.tabu}
                    onOpenChange={() => toggleSection('tabu')}
                  >
                    <CollapsibleTrigger className="flex w-full items-center justify-between rounded-xl border border-border/60 bg-muted/40 px-4 py-3 text-sm font-medium transition-colors hover:bg-muted">
                      <span className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-chart-5/10">
                          <ListX className="size-4 text-chart-5" />
                        </div>
                        Tabu Search
                      </span>
                      {expandedSections.tabu ? (
                        <ChevronUp className="size-4" />
                      ) : (
                        <ChevronDown className="size-4" />
                      )}
                    </CollapsibleTrigger>

                    <CollapsibleContent className="space-y-4 pt-4">
                      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                        <Label className="text-sm font-medium">
                          Enable Tabu Search
                        </Label>
                        <Switch
                          checked={config.tabuSearchEnabled}
                          onCheckedChange={(v) =>
                            updateConfig('tabuSearchEnabled', v)
                          }
                          className="data-[state=checked]:bg-primary"
                        />
                      </div>

                      {config.tabuSearchEnabled && (
                        <div className="space-y-4">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">
                                Tabu Tenure
                              </Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
                                {config.tabuTenure}
                              </span>
                            </div>
                            <Slider
                              value={[config.tabuTenure]}
                              onValueChange={([v]) =>
                                updateConfig('tabuTenure', v)
                              }
                              min={10}
                              max={200}
                              step={5}
                            />
                          </div>

                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">
                                Max Tabu List Size
                              </Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
                                {config.maxTabuListSize.toLocaleString()}
                              </span>
                            </div>
                            <Slider
                              value={[config.maxTabuListSize]}
                              onValueChange={([v]) =>
                                updateConfig('maxTabuListSize', v)
                              }
                              min={100}
                              max={5000}
                              step={100}
                            />
                          </div>

                          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                            <Label className="text-sm font-medium">
                              Aspiration Enabled
                            </Label>
                            <Switch
                              checked={config.aspirationEnabled}
                              onCheckedChange={(v) =>
                                updateConfig('aspirationEnabled', v)
                              }
                              className="data-[state=checked]:bg-primary"
                            />
                          </div>
                        </div>
                      )}
                    </CollapsibleContent>
                  </Collapsible>

                  <Separator />

                  {/* Intensification Configuration */}
                  <Collapsible
                    open={expandedSections.intensification}
                    onOpenChange={() => toggleSection('intensification')}
                  >
                    <CollapsibleTrigger className="flex w-full items-center justify-between rounded-xl border border-border/60 bg-muted/40 px-4 py-3 text-sm font-medium transition-colors hover:bg-muted">
                      <span className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-chart-1/10">
                          <Zap className="size-4 text-chart-1" />
                        </div>
                        Intensification
                      </span>
                      {expandedSections.intensification ? (
                        <ChevronUp className="size-4" />
                      ) : (
                        <ChevronDown className="size-4" />
                      )}
                    </CollapsibleTrigger>

                    <CollapsibleContent className="space-y-4 pt-4">
                      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                        <Label className="text-sm font-medium">
                          Enable Intensification
                        </Label>
                        <Switch
                          checked={config.enableIntensification}
                          onCheckedChange={(v) =>
                            updateConfig('enableIntensification', v)
                          }
                          className="data-[state=checked]:bg-primary"
                        />
                      </div>

                      {config.enableIntensification && (
                        <div className="space-y-4">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">
                                Intensification Iterations
                              </Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
                                {config.intensificationIterations.toLocaleString()}
                              </span>
                            </div>
                            <Slider
                              value={[config.intensificationIterations]}
                              onValueChange={([v]) =>
                                updateConfig('intensificationIterations', v)
                              }
                              min={500}
                              max={10000}
                              step={500}
                            />
                          </div>

                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">
                                Max Attempts
                              </Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
                                {config.maxIntensificationAttempts}
                              </span>
                            </div>
                            <Slider
                              value={[config.maxIntensificationAttempts]}
                              onValueChange={([v]) =>
                                updateConfig('maxIntensificationAttempts', v)
                              }
                              min={1}
                              max={10}
                              step={1}
                            />
                          </div>

                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">
                                Stagnation Limit
                              </Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
                                {config.intensificationStagnationLimit}
                              </span>
                            </div>
                            <Slider
                              value={[config.intensificationStagnationLimit]}
                              onValueChange={([v]) =>
                                updateConfig(
                                  'intensificationStagnationLimit',
                                  v,
                                )
                              }
                              min={50}
                              max={2000}
                              step={50}
                            />
                          </div>

                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">
                                Early Stop (No Best Improve)
                              </Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
                                {
                                  config.intensificationEarlyStopNoBestImproveIterations
                                }
                              </span>
                            </div>
                            <Slider
                              value={[
                                config.intensificationEarlyStopNoBestImproveIterations,
                              ]}
                              onValueChange={([v]) =>
                                updateConfig(
                                  'intensificationEarlyStopNoBestImproveIterations',
                                  v,
                                )
                              }
                              min={50}
                              max={5000}
                              step={50}
                            />
                          </div>

                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">
                                Budget Fraction of Max Iterations
                              </Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
                                {config.intensificationBudgetFractionOfMaxIterations.toFixed(
                                  2,
                                )}
                              </span>
                            </div>
                            <Slider
                              value={[
                                config.intensificationBudgetFractionOfMaxIterations,
                              ]}
                              onValueChange={([v]) =>
                                updateConfig(
                                  'intensificationBudgetFractionOfMaxIterations',
                                  Number(v.toFixed(2)),
                                )
                              }
                              min={0.01}
                              max={1}
                              step={0.01}
                            />
                          </div>

                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">
                                Targeted Selection Rate
                              </Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">
                                {(
                                  config.intensificationTargetedSelectionRate *
                                  100
                                ).toFixed(0)}
                                %
                              </span>
                            </div>
                            <Slider
                              value={[
                                config.intensificationTargetedSelectionRate,
                              ]}
                              onValueChange={([v]) =>
                                updateConfig(
                                  'intensificationTargetedSelectionRate',
                                  Number(v.toFixed(2)),
                                )
                              }
                              min={0}
                              max={1}
                              step={0.05}
                            />
                          </div>

                          <div className="space-y-2">
                            <Label className="text-xs font-medium">
                              Start Temperature Mode
                            </Label>
                            <Select
                              value={config.intensificationStartTemperatureMode}
                              onValueChange={(v) =>
                                updateConfig(
                                  'intensificationStartTemperatureMode',
                                  v as SAConfig['intensificationStartTemperatureMode'],
                                )
                              }
                            >
                              <SelectTrigger className="h-9 w-full text-sm bg-secondary/30 border-border/60">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="phase1-end">
                                  Phase 1 End
                                </SelectItem>
                                <SelectItem value="initial-reset">
                                  Initial Reset
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-2">
                              <Label className="text-xs font-medium">
                                Start Temp Multiplier
                              </Label>
                              <Input
                                type="number"
                                min={0.01}
                                step={0.01}
                                value={
                                  config.intensificationStartTempMultiplier
                                }
                                onChange={(event) => {
                                  const parsed = Number(event.target.value)
                                  if (Number.isFinite(parsed)) {
                                    updateConfig(
                                      'intensificationStartTempMultiplier',
                                      parsed,
                                    )
                                  }
                                }}
                                className="h-9"
                              />
                            </div>
                            <div className="space-y-2">
                              <Label className="text-xs font-medium">
                                Start Temp Cap Ratio
                              </Label>
                              <Input
                                type="number"
                                min={0.01}
                                step={0.01}
                                value={config.intensificationStartTempCapRatio}
                                onChange={(event) => {
                                  const parsed = Number(event.target.value)
                                  if (Number.isFinite(parsed)) {
                                    updateConfig(
                                      'intensificationStartTempCapRatio',
                                      parsed,
                                    )
                                  }
                                }}
                                className="h-9"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                            <Label className="text-sm font-medium">
                              Use Tabu in Intensification
                            </Label>
                            <Switch
                              checked={config.intensificationUseTabu}
                              onCheckedChange={(v) =>
                                updateConfig('intensificationUseTabu', v)
                              }
                              className="data-[state=checked]:bg-primary"
                            />
                          </div>

                          <div className="space-y-2">
                            <Label className="text-xs font-medium">
                              Operator Selection Mode
                            </Label>
                            <Select
                              value={config.operatorSelectionMode}
                              onValueChange={(v) =>
                                updateConfig(
                                  'operatorSelectionMode',
                                  v as SAConfig['operatorSelectionMode'],
                                )
                              }
                            >
                              <SelectTrigger className="h-9 w-full text-sm bg-secondary/30 border-border/60">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="hybrid">Hybrid</SelectItem>
                                <SelectItem value="roulette-wheel">
                                  Roulette Wheel
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-3 rounded-lg border border-border/60 bg-muted/20 p-3">
                            <Label className="text-xs font-medium">
                              Targeted Repair Operators
                            </Label>
                            <div className="space-y-2">
                              {DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES.map(
                                (operatorName) => (
                                  <label
                                    key={operatorName}
                                    className="flex items-center gap-2 text-sm cursor-pointer"
                                  >
                                    <Checkbox
                                      checked={config.intensificationTargetedOperatorNames.includes(
                                        operatorName,
                                      )}
                                      onCheckedChange={(checked) =>
                                        toggleTargetedOperator(
                                          operatorName,
                                          checked === true,
                                        )
                                      }
                                    />
                                    <span>{operatorName}</span>
                                  </label>
                                ),
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </CollapsibleContent>
                  </Collapsible>
                </div>

                <SheetFooter className="sticky bottom-0 z-10 mx-4 flex-col gap-2 rounded-t-lg bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:flex-row sm:justify-end">
                  <SheetClose asChild>
                    <Button variant="outline" className="w-full sm:w-auto">
                      Cancel
                    </Button>
                  </SheetClose>
                  <Button
                    onClick={handleStartOptimization}
                    className="w-full bg-gradient-to-r from-primary to-primary/90 sm:w-auto"
                    disabled={isStartingOptimization}
                  >
                    {isStartingOptimization ? (
                      <Loader2 className="mr-2 size-4 animate-spin" />
                    ) : (
                      <Sparkles className="mr-2 size-4" />
                    )}
                    {isStartingOptimization
                      ? 'Starting...'
                      : 'Start Optimization'}
                  </Button>
                </SheetFooter>
              </SheetContent>
            </Sheet>
          </div>

          {/* Active Optimization Indicator */}
          {isRunning && activeOptimizationData && progressData && (
            <ActiveOptimizationCard
              data={{
                optimizationId: activeOptimizationId!,
                iteration: progressData.iteration || 0,
                currentCost: progressData.currentCost || 0,
                bestCost: progressData.bestCost || 0,
                temperature: progressData.temperature || 0,
                hardViolations: progressData.hardViolations || 0,
                softViolations: progressData.softViolations || 0,
                tabuHits: progressData.tabuHits || 0,
                tabuSize: progressData.tabuSize || 0,
                progress: progressData.progress || 0,
                initialCost: progressData.initialCost || 0,
                improvement: progressData.improvement || 0,
                timestamp: Date.now(),
                acceptedMoves: progressData.acceptedMoves || 0,
                rejectedMoves: progressData.rejectedMoves || 0,
                totalReheats: progressData.totalReheats || 0,
                convergenceIteration: progressData.convergenceIteration || 0,
                stagnationCount: progressData.stagnationCount || 0,
                phase: progressData.phase || 'phase1',
              }}
              maxIterations={
                activeOptimizationData.parameters?.maxIterations ||
                activeOptimizationData.config?.maxIterations ||
                20000
              }
              onStop={() => handleStopOptimization(activeOptimizationId!)}
              isStopping={false}
            />
          )}

          {/* Results Table */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Optimization Results</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Name</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-center">Hard V.</TableHead>
                      <TableHead className="text-center">Soft V.</TableHead>
                      <TableHead className="text-right">Best Cost</TableHead>
                      <TableHead className="text-right">Created</TableHead>
                      <TableHead className="w-[50px]" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoadingOptimizations ? (
                      <TableRow>
                        <TableCell colSpan={7} className="p-4">
                          <TableSkeleton
                            columns={7}
                            rows={7}
                            compact
                            className="border-0 bg-transparent p-0"
                          />
                        </TableCell>
                      </TableRow>
                    ) : listItems.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="h-24 text-center text-muted-foreground"
                        >
                          No optimization results yet. Start your first
                          optimization!
                        </TableCell>
                      </TableRow>
                    ) : (
                      listItems.map((item) => (
                        <TableRow key={item.id} className="hover:bg-muted/50">
                          <TableCell>
                            <div className="font-medium">{item.name}</div>
                            {item.iteration !== undefined &&
                              item.maxIterations !== undefined && (
                                <div className="text-xs text-muted-foreground">
                                  Iteration {item.iteration.toLocaleString()} /{' '}
                                  {item.maxIterations}
                                </div>
                              )}
                          </TableCell>
                          <TableCell>{getStatusBadge(item.status)}</TableCell>
                          <TableCell className="text-center">
                            {item.hardViolations !== undefined ? (
                              <span
                                className={`font-mono text-sm ${item.hardViolations === 0 ? 'text-green-600' : 'text-red-600'}`}
                              >
                                {item.hardViolations}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            {item.softViolations !== undefined ? (
                              <span className="font-mono text-sm text-yellow-600">
                                {item.softViolations}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm">
                            {item.bestCost !== undefined ? item.bestCost : '-'}
                          </TableCell>
                          <TableCell className="text-right text-sm text-muted-foreground">
                            {formatDate(item.createdAt)}
                          </TableCell>
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-8"
                                >
                                  <MoreHorizontal className="size-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <Link
                                  to="/optimization/detail/$id"
                                  params={{ id: item.id }}
                                >
                                  <DropdownMenuItem>
                                    <Eye className="mr-2 size-4" />
                                    View Details
                                  </DropdownMenuItem>
                                </Link>
                                {item.status === OptimizationStatus.RUNNING && (
                                  <Link
                                    to="/optimization/monitor/$id"
                                    params={{ id: item.id }}
                                  >
                                    <DropdownMenuItem>
                                      <Activity className="mr-2 size-4" />
                                      Monitor
                                    </DropdownMenuItem>
                                  </Link>
                                )}
                                <DropdownMenuSeparator />
                                <Link
                                  to="/optimization/$id/view-simple"
                                  params={{ id: item.id }}
                                  search={{ basis: 'class' }}
                                >
                                  <DropdownMenuItem>
                                    <Calendar className="mr-2 size-4" />
                                    View Schedules Based on Class
                                  </DropdownMenuItem>
                                </Link>
                                <Link
                                  to="/optimization/$id/view-simple"
                                  params={{ id: item.id }}
                                  search={{ basis: 'lecturer' }}
                                >
                                  <DropdownMenuItem>
                                    <Users className="mr-2 size-4" />
                                    View Schedules Based on Lecturer
                                  </DropdownMenuItem>
                                </Link>
                                <Link
                                  to="/optimization/$id/view-simple"
                                  params={{ id: item.id }}
                                  search={{ basis: 'room' }}
                                >
                                  <DropdownMenuItem>
                                    <MapPin className="mr-2 size-4" />
                                    View Schedules Based on Room
                                  </DropdownMenuItem>
                                </Link>
                                <Link
                                  to="/optimization/$id/view-complex"
                                  params={{ id: item.id }}
                                >
                                  <DropdownMenuItem>
                                    <BarChart3 className="mr-2 size-4" />
                                    View Detailed Schedule
                                  </DropdownMenuItem>
                                </Link>
                                <DropdownMenuItem
                                  disabled={
                                    item.status !==
                                      OptimizationStatus.COMPLETED ||
                                    downloadingTimetablePdfId === item.id
                                  }
                                  onClick={() =>
                                    handleDownloadTimetablePdf(
                                      item,
                                      'color',
                                      'class',
                                    )
                                  }
                                >
                                  {downloadingTimetablePdfId === item.id ? (
                                    <Loader2 className="mr-2 size-4 animate-spin" />
                                  ) : (
                                    <Download className="mr-2 size-4" />
                                  )}
                                  {downloadingTimetablePdfId === item.id
                                    ? 'Downloading Timetable PDF...'
                                    : 'Download Timetable PDF (Color)'}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={
                                    item.status !==
                                      OptimizationStatus.COMPLETED ||
                                    downloadingTimetablePdfId === item.id
                                  }
                                  onClick={() =>
                                    handleDownloadTimetablePdf(
                                      item,
                                      'plain',
                                      'class',
                                    )
                                  }
                                >
                                  {downloadingTimetablePdfId === item.id ? (
                                    <Loader2 className="mr-2 size-4 animate-spin" />
                                  ) : (
                                    <Download className="mr-2 size-4" />
                                  )}
                                  {downloadingTimetablePdfId === item.id
                                    ? 'Downloading Timetable PDF...'
                                    : 'Download Timetable PDF (White)'}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={
                                    item.status !==
                                      OptimizationStatus.COMPLETED ||
                                    downloadingTimetablePdfId === item.id
                                  }
                                  onClick={() =>
                                    handleDownloadTimetablePdf(
                                      item,
                                      'color',
                                      'lecturer',
                                    )
                                  }
                                >
                                  {downloadingTimetablePdfId === item.id ? (
                                    <Loader2 className="mr-2 size-4 animate-spin" />
                                  ) : (
                                    <Users className="mr-2 size-4" />
                                  )}
                                  {downloadingTimetablePdfId === item.id
                                    ? 'Downloading Timetable PDF...'
                                    : 'Download Timetable PDF by Lecturer (Color)'}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={
                                    item.status !==
                                      OptimizationStatus.COMPLETED ||
                                    downloadingTimetablePdfId === item.id
                                  }
                                  onClick={() =>
                                    handleDownloadTimetablePdf(
                                      item,
                                      'plain',
                                      'lecturer',
                                    )
                                  }
                                >
                                  {downloadingTimetablePdfId === item.id ? (
                                    <Loader2 className="mr-2 size-4 animate-spin" />
                                  ) : (
                                    <Users className="mr-2 size-4" />
                                  )}
                                  {downloadingTimetablePdfId === item.id
                                    ? 'Downloading Timetable PDF...'
                                    : 'Download Timetable PDF by Lecturer (White)'}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem disabled>
                                  <FileText className="mr-2 size-4" />
                                  View Logs
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() =>
                                    openRenameDialog(item.id, item.name)
                                  }
                                >
                                  <Edit3 className="mr-2 size-4" />
                                  Rename
                                </DropdownMenuItem>
                                {item.status === OptimizationStatus.RUNNING && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      handleStopOptimization(item.id)
                                    }
                                  >
                                    <Pause className="mr-2 size-4" />
                                    Stop
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => {
                                    setItemToDelete(item.id)
                                    setDeleteDialogOpen(true)
                                  }}
                                  className="text-destructive focus:text-destructive"
                                >
                                  <Trash2 className="mr-2 size-4" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              {/* Pagination Controls */}
              {paginatedOptimizations?.meta &&
                paginatedOptimizations.meta.totalPages > 1 && (
                  <div className="flex items-center justify-between px-2 pt-4 border-t">
                    <div className="text-sm text-muted-foreground">
                      Showing{' '}
                      {(paginatedOptimizations.meta.page - 1) *
                        paginatedOptimizations.meta.pageSize +
                        1}{' '}
                      -{' '}
                      {Math.min(
                        paginatedOptimizations.meta.page *
                          paginatedOptimizations.meta.pageSize,
                        paginatedOptimizations.meta.totalItems,
                      )}{' '}
                      of {paginatedOptimizations.meta.totalItems} results
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={
                          !paginatedOptimizations.meta.hasPreviousPage ||
                          isLoadingOptimizations
                        }
                      >
                        <ChevronLeft className="h-4 w-4 mr-1" />
                        Previous
                      </Button>
                      <div className="flex items-center gap-1">
                        {Array.from(
                          { length: paginatedOptimizations.meta.totalPages },
                          (_, i) => i + 1,
                        )
                          .filter((p) => {
                            // Show first page, last page, current page, and pages around current
                            const current = paginatedOptimizations.meta.page
                            return (
                              p === 1 ||
                              p === paginatedOptimizations.meta.totalPages ||
                              (p >= current - 1 && p <= current + 1)
                            )
                          })
                          .map((p, idx, arr) => (
                            <div key={p} className="flex items-center">
                              {idx > 0 && arr[idx - 1] !== p - 1 && (
                                <span className="px-2 text-muted-foreground">
                                  ...
                                </span>
                              )}
                              <Button
                                variant={
                                  p === paginatedOptimizations.meta.page
                                    ? 'default'
                                    : 'outline'
                                }
                                size="sm"
                                className="w-8 h-8 p-0"
                                onClick={() => setPage(p)}
                                disabled={isLoadingOptimizations}
                              >
                                {p}
                              </Button>
                            </div>
                          ))}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setPage((p) =>
                            Math.min(
                              paginatedOptimizations.meta.totalPages,
                              p + 1,
                            ),
                          )
                        }
                        disabled={
                          !paginatedOptimizations.meta.hasNextPage ||
                          isLoadingOptimizations
                        }
                      >
                        Next
                        <ChevronRight className="h-4 w-4 ml-1" />
                      </Button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">
                        Page size:
                      </span>
                      <select
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value))
                          setPage(1)
                        }}
                        className="h-8 w-20 rounded-md border border-input bg-background px-2 text-sm"
                        disabled={isLoadingOptimizations}
                      >
                        <option value={5}>5</option>
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={50}>50</option>
                      </select>
                    </div>
                  </div>
                )}
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Delete Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Deletion</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this optimization result? This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setItemToDelete(null)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Rename Dialog */}
      <Dialog open={renameDialogOpen} onOpenChange={setRenameDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Optimization</DialogTitle>
            <DialogDescription>
              Enter a new name for this optimization result.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Optimization name"
              className="w-full"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRenameDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleRename} disabled={!newName.trim()}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
