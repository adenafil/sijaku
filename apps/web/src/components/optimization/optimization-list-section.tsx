import { Link } from '@tanstack/react-router';
import {
  AlertCircle,
  Activity,
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  Eye,
  MapPin,
  Loader2,
  MoreHorizontal,
  Pause,
  Share2,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { OptimizationStatus } from '@/integrations/api/optimization/optimization.types';
import {
  OptimizationDownloadMenuItems,
  type TimetablePdfDownloadState,
} from './optimization-download-menu-items';
import type {
  OptimizationListItem,
  SetBooleanState,
} from './optimization-page.types';

interface OptimizationPaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

interface PaginatedOptimizationsView {
  meta?: OptimizationPaginationMeta;
}

interface OptimizationListSectionProps {
  downloadingTimetablePdf: TimetablePdfDownloadState;
  handleDownloadTimetablePdf: (
    item: OptimizationListItem,
    variant: 'color' | 'plain',
    basis: 'class' | 'lecturer' | 'summary',
  ) => void;
  handleStopOptimization: (id: string) => void;
  isLoadingOptimizations: boolean;
  listItems: OptimizationListItem[];
  pageSize: number;
  paginatedOptimizations: PaginatedOptimizationsView | undefined;
  setDeleteDialogOpen: SetBooleanState;
  setItemToDelete: (id: string | null) => void;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  setPageSize: React.Dispatch<React.SetStateAction<number>>;
  onShareTimetable: (item: OptimizationListItem) => void;
}

export function OptimizationListSection({
  downloadingTimetablePdf,
  handleDownloadTimetablePdf,
  handleStopOptimization,
  isLoadingOptimizations,
  listItems,
  pageSize,
  paginatedOptimizations,
  setDeleteDialogOpen,
  setItemToDelete,
  setPage,
  setPageSize,
  onShareTimetable,
}: OptimizationListSectionProps) {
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
        );
      case OptimizationStatus.RUNNING:
        return (
          <Badge
            variant="outline"
            className="border-blue-500/50 bg-blue-500/10 text-blue-600 dark:text-blue-400 animate-pulse"
          >
            <Loader2 className="mr-1 size-3 animate-spin" />
            Running
          </Badge>
        );
      case OptimizationStatus.PENDING:
        return (
          <Badge
            variant="outline"
            className="border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-400"
          >
            <Clock className="mr-1 size-3" />
            Pending
          </Badge>
        );
      case OptimizationStatus.FAILED:
        return (
          <Badge
            variant="outline"
            className="border-red-500/50 bg-red-500/10 text-red-600 dark:text-red-400"
          >
            <XCircle className="mr-1 size-3" />
            Failed
          </Badge>
        );
      case OptimizationStatus.CANCELLED:
        return (
          <Badge
            variant="outline"
            className="border-gray-500/50 bg-gray-500/10 text-gray-600 dark:text-gray-400"
          >
            <AlertCircle className="mr-1 size-3" />
            Cancelled
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const formatDate = (dateString: string | Date) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const meta = paginatedOptimizations?.meta;

  return (
    <>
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
                  <TableHead className="hidden text-center sm:table-cell">Hard V.</TableHead>
                  <TableHead className="hidden text-center sm:table-cell">Soft V.</TableHead>
                  <TableHead className="hidden text-right md:table-cell">Best Cost</TableHead>
                  <TableHead className="hidden text-right lg:table-cell">Created</TableHead>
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
                        {item.failureCode === 'INITIAL_SOLUTION_INFEASIBLE' ? (
                          <div className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                            {item.unplacedCount ?? 0} kelas tidak dapat
                            ditempatkan
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell>{getStatusBadge(item.status)}</TableCell>
                       <TableCell className="hidden text-center sm:table-cell">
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
                       <TableCell className="hidden text-center sm:table-cell">
                        {item.softViolations !== undefined ? (
                          <span className="font-mono text-sm text-yellow-600">
                            {item.softViolations}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                       <TableCell className="hidden text-right font-mono text-sm md:table-cell">
                        {item.bestCost !== undefined ? item.bestCost : '-'}
                      </TableCell>
                       <TableCell className="hidden text-right text-sm text-muted-foreground lg:table-cell">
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
                                View Details Optimization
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
                              to="/optimization/$id/view-complex"
                              params={{ id: item.id }}
                            >
                              <DropdownMenuItem>
                                <BarChart3 className="mr-2 size-4" />
                                Edit Schedules (Complex View)
                              </DropdownMenuItem>
                            </Link>
                            <Link
                              to="/optimization/$id/view-simple"
                              params={{ id: item.id }}
                              search={{ basis: 'class' }}
                            >
                              <DropdownMenuItem>
                                <Calendar className="mr-2 size-4" />
                                Edit Schedules Based on Class
                              </DropdownMenuItem>
                            </Link>
                            <Link
                              to="/optimization/$id/view-simple"
                              params={{ id: item.id }}
                              search={{ basis: 'lecturer' }}
                            >
                              <DropdownMenuItem>
                                <Users className="mr-2 size-4" />
                                Edit Schedules Based on Lecturer
                              </DropdownMenuItem>
                            </Link>
                            <Link
                              to="/optimization/$id/view-simple"
                              params={{ id: item.id }}
                              search={{ basis: 'room' }}
                            >
                              <DropdownMenuItem>
                                <MapPin className="mr-2 size-4" />
                                Edit Schedules Based on Room
                              </DropdownMenuItem>
                            </Link>
                            <DropdownMenuSeparator />
                            <OptimizationDownloadMenuItems
                              item={item}
                              downloadState={downloadingTimetablePdf}
                              onDownload={(variant, basis) =>
                                handleDownloadTimetablePdf(item, variant, basis)
                              }
                            />
                            {item.status === OptimizationStatus.COMPLETED ? (
                              <DropdownMenuItem
                                onClick={() => onShareTimetable(item)}
                              >
                                <Share2 className="mr-2 size-4" />
                                Buat link publik
                              </DropdownMenuItem>
                            ) : null}
                            {item.status === OptimizationStatus.RUNNING && (
                              <DropdownMenuItem
                                onClick={() => handleStopOptimization(item.id)}
                              >
                                <Pause className="mr-2 size-4" />
                                Stop
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => {
                                setItemToDelete(item.id);
                                setDeleteDialogOpen(true);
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
          {meta && meta.totalPages > 1 && (
             <div className="flex flex-col gap-3 border-t px-2 pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
               <div className="text-sm text-muted-foreground">
                Showing {(meta.page - 1) * meta.pageSize + 1} -{' '}
                {Math.min(meta.page * meta.pageSize, meta.totalItems)} of{' '}
                {meta.totalItems} results
              </div>
               <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={!meta.hasPreviousPage || isLoadingOptimizations}
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </Button>
                 <div className="hidden items-center gap-1 sm:flex">
                  {Array.from({ length: meta.totalPages }, (_, i) => i + 1)
                    .filter((p) => {
                      // Show first page, last page, current page, and pages around current
                      const current = meta.page;
                      return (
                        p === 1 ||
                        p === meta.totalPages ||
                        (p >= current - 1 && p <= current + 1)
                      );
                    })
                    .map((p, idx, arr) => (
                      <div key={p} className="flex items-center">
                        {idx > 0 && arr[idx - 1] !== p - 1 && (
                          <span className="px-2 text-muted-foreground">
                            ...
                          </span>
                        )}
                        <Button
                          variant={p === meta.page ? 'default' : 'outline'}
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
                    setPage((p) => Math.min(meta.totalPages, p + 1))
                  }
                  disabled={!meta.hasNextPage || isLoadingOptimizations}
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
                    setPageSize(Number(e.target.value));
                    setPage(1);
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
    </>
  );
}
