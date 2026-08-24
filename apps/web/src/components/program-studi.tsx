import { useDeferredValue, useMemo, useState } from 'react';
import {
  AlertCircle,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  Trash2,
  UsersRound,
} from 'lucide-react';
import { DashboardHeader } from '@/components/dashboard-header';
import {
  ProgramStudiDeleteDialog,
  ProgramStudiFormDialog,
} from '@/components/program-studi/index';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import {
  type ProgramStudiManagementItem,
  useProgramStudiManagement,
} from '@/integrations/api/program-studi';

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
});

function isInUse(item: ProgramStudiManagementItem) {
  return item.usage.lecturerCount > 0 || item.usage.courseClassCount > 0;
}

export default function ProgramStudiPage() {
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search.trim().toLocaleLowerCase());
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] =
    useState<ProgramStudiManagementItem | null>(null);
  const [deletingItem, setDeletingItem] =
    useState<ProgramStudiManagementItem | null>(null);
  const {
    data = [],
    isPending,
    isError,
    error,
    refetch,
  } = useProgramStudiManagement();

  const filteredItems = useMemo(() => {
    if (!deferredSearch) return data;
    return data.filter((item) =>
      `${item.code} ${item.name}`.toLocaleLowerCase().includes(deferredSearch),
    );
  }, [data, deferredSearch]);

  const usedCount = useMemo(() => data.filter(isInUse).length, [data]);

  const columns: DataTableColumn<ProgramStudiManagementItem>[] = [
    {
      key: 'code',
      header: 'Kode',
      cell: (item) => (
        <Badge
          variant="outline"
          className="bg-primary/5 font-mono font-semibold text-primary"
        >
          {item.code}
        </Badge>
      ),
    },
    {
      key: 'name',
      header: 'Nama',
      cell: (item) => <span className="font-medium">{item.name}</span>,
    },
    {
      key: 'lecturers',
      header: 'Dosen',
      className: 'hidden sm:table-cell',
      cell: (item) => (
        <span className="tabular-nums text-muted-foreground">
          {item.usage.lecturerCount}
        </span>
      ),
    },
    {
      key: 'classes',
      header: 'Kelas',
      className: 'hidden md:table-cell',
      cell: (item) => (
        <span className="tabular-nums text-muted-foreground">
          {item.usage.courseClassCount}
        </span>
      ),
    },
    {
      key: 'updatedAt',
      header: 'Diperbarui',
      className: 'hidden lg:table-cell',
      cell: (item) => (
        <span className="text-sm text-muted-foreground">
          {dateFormatter.format(new Date(item.updatedAt))}
        </span>
      ),
    },
  ];

  const openCreate = () => {
    setEditingItem(null);
    setFormOpen(true);
  };

  const openEdit = (item: ProgramStudiManagementItem) => {
    setEditingItem(item);
    setFormOpen(true);
  };

  return (
    <>
      <DashboardHeader
        title="Program Studi"
        description="Kelola master Program Studi yang digunakan di seluruh versi akademik."
      />
      <main className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                  <GraduationCap className="size-5" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold">
                    Daftar Program Studi
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {isPending
                      ? 'Memuat data...'
                      : `${data.length} Program Studi, ${usedCount} sedang digunakan`}
                  </p>
                </div>
              </div>
            </div>
            <Button onClick={openCreate} disabled={isPending}>
              <Plus className="size-4" />
              Tambah Program Studi
            </Button>
          </div>

          <Card className="border-border/60 shadow-sm">
            <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <UsersRound className="size-4 text-muted-foreground" />
                Master Data Global
              </CardTitle>
              <div className="relative w-full sm:max-w-sm">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="pl-9"
                  placeholder="Cari kode atau nama..."
                  aria-label="Cari Program Studi"
                />
              </div>
            </CardHeader>
            <CardContent>
              {isPending ? (
                <TableSkeleton columns={6} rows={6} />
              ) : isError ? (
                <div className="flex min-h-56 flex-col items-center justify-center gap-3 text-center">
                  <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                    <AlertCircle className="size-5" />
                  </div>
                  <div>
                    <p className="font-medium">Data tidak dapat dimuat</p>
                    <p className="mt-1 max-w-md text-sm text-muted-foreground">
                      {error instanceof Error
                        ? error.message
                        : 'Terjadi kesalahan saat memuat Program Studi.'}
                    </p>
                  </div>
                  <Button variant="outline" onClick={() => void refetch()}>
                    Coba Lagi
                  </Button>
                </div>
              ) : data.length === 0 ? (
                <div className="flex min-h-64 flex-col items-center justify-center gap-4 text-center">
                  <div className="flex size-12 items-center justify-center rounded-xl border bg-muted/40 text-muted-foreground">
                    <GraduationCap className="size-6" />
                  </div>
                  <div>
                    <p className="font-medium">Belum ada Program Studi</p>
                    <p className="mt-1 max-w-md text-sm text-muted-foreground">
                      Tambahkan Program Studi sebelum membuat dosen atau kelas
                      mata kuliah.
                    </p>
                  </div>
                  <Button onClick={openCreate}>
                    <Plus className="size-4" />
                    Tambah Program Studi
                  </Button>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="flex min-h-40 flex-col items-center justify-center text-center">
                  <p className="font-medium">Program Studi tidak ditemukan</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Coba gunakan kode atau nama yang berbeda.
                  </p>
                </div>
              ) : (
                <DataTable
                  data={filteredItems}
                  columns={columns}
                  defaultRowsPerPage={25}
                  rowActions={(item) => {
                    const itemInUse = isInUse(item);
                    return (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 text-muted-foreground hover:text-foreground"
                          aria-label={`Edit ${item.name}`}
                          onClick={() => openEdit(item)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <span
                          title={
                            itemInUse
                              ? 'Tidak dapat dihapus karena masih digunakan.'
                              : undefined
                          }
                        >
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground hover:text-destructive"
                            aria-label={`Hapus ${item.name}`}
                            disabled={itemInUse}
                            onClick={() => setDeletingItem(item)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </span>
                      </>
                    );
                  }}
                />
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      <ProgramStudiFormDialog
        open={formOpen}
        item={editingItem}
        onClose={() => {
          setFormOpen(false);
          setEditingItem(null);
        }}
      />
      <ProgramStudiDeleteDialog
        item={deletingItem}
        onClose={() => setDeletingItem(null)}
      />
    </>
  );
}
