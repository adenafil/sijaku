'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Link2,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldOff,
  Trash2,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { toast } from 'sonner';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useCreateTimetableShare,
  useDeleteTimetableShare,
  useRevokeTimetableShare,
  useTimetableShares,
  useUpdateTimetableSharePdf,
} from '@/integrations/api/optimization/optimization.hooks';
import type {
  TimetableShare,
  TimetableShareBasis,
  TimetableShareVariant,
} from '@/integrations/api/optimization/optimization.types';
import {
  buildTimetableQrFilename,
  downloadQrCanvas,
  TIMETABLE_QR_DISPLAY_STYLE,
} from './timetable-share-qr';

interface TimetableShareDialogProps {
  optimizationId: string | null;
  optimizationName: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type ConfirmAction = { type: 'revoke' | 'delete'; share: TimetableShare };
type QrShare = { id: string; url: string; filename: string };

function formatDate(value: string | null) {
  if (!value) return 'Belum pernah';
  return new Date(value).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function shareLabel(share: TimetableShare) {
  const basisLabel =
    share.basis === 'class'
      ? 'Kelas'
      : share.basis === 'lecturer'
        ? 'Dosen'
        : 'Ringkasan Kelas';
  return `${basisLabel} · ${share.variant === 'color' ? 'Berwarna' : 'Putih'}`;
}

export function TimetableShareDialog({
  optimizationId,
  optimizationName,
  open,
  onOpenChange,
}: TimetableShareDialogProps) {
  const [basis, setBasis] = useState<TimetableShareBasis>('class');
  const [variant, setVariant] = useState<TimetableShareVariant>('color');
  const [origin, setOrigin] = useState('');
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);
  const [qrShare, setQrShare] = useState<QrShare | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(
    null,
  );
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const shares = useTimetableShares(
    optimizationId ?? '',
    open && !!optimizationId,
  );
  const createShare = useCreateTimetableShare();
  const updateShare = useUpdateTimetableSharePdf();
  const revokeShare = useRevokeTimetableShare();
  const deleteShare = useDeleteTimetableShare();

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (!open) {
      setCopiedShareId(null);
      setQrShare(null);
      setConfirmAction(null);
    }
  }, [open]);

  const { activeShares, revokedShares } = useMemo(() => {
    const active: TimetableShare[] = [];
    const revoked: TimetableShare[] = [];
    for (const share of shares.data ?? []) {
      if (share.revokedAt) revoked.push(share);
      else active.push(share);
    }
    return { activeShares: active, revokedShares: revoked };
  }, [shares.data]);

  const duplicateActiveShare = activeShares.find(
    (share) => share.basis === basis && share.variant === variant,
  );

  const absoluteUrl = (path: string) => `${origin}${path}`;

  const handleCreate = async () => {
    if (!optimizationId) return;
    try {
      const share = await createShare.mutateAsync({
        id: optimizationId,
        basis,
        variant,
      });
      setQrShare({
        id: share.id,
        url: absoluteUrl(share.path),
        filename: buildTimetableQrFilename(share.filename),
      });
      toast.success('Link publik berhasil dibuat');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Link publik gagal dibuat',
      );
    }
  };

  const copyPublicUrl = async (url: string, shareId: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedShareId(shareId);
      toast.success('Link disalin');
    } catch {
      toast.error('Link tidak dapat disalin. Salin URL secara manual.');
    }
  };

  const handleCopy = async (share: TimetableShare) => {
    if (!share.path) return;
    await copyPublicUrl(absoluteUrl(share.path), share.id);
  };

  const handleOpenQr = (share: TimetableShare) => {
    if (!share.path) return;
    setQrShare({
      id: share.id,
      url: absoluteUrl(share.path),
      filename: buildTimetableQrFilename(share.filename),
    });
  };

  const handleDownloadQr = () => {
    if (!qrShare || !qrCanvasRef.current) return;
    downloadQrCanvas(qrCanvasRef.current, qrShare.filename);
    toast.success('QR Code diunduh');
  };

  const handleUpdate = async (shareId: string) => {
    if (!optimizationId) return;
    try {
      await updateShare.mutateAsync({ id: optimizationId, shareId });
      toast.success('PDF publik berhasil diperbarui');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'PDF publik gagal diperbarui',
      );
    }
  };

  const handleConfirmedAction = async () => {
    if (!optimizationId || !confirmAction) return;
    const { type, share } = confirmAction;
    try {
      if (type === 'revoke') {
        await revokeShare.mutateAsync({
          id: optimizationId,
          shareId: share.id,
        });
        toast.success('Link publik dicabut');
      } else {
        await deleteShare.mutateAsync({
          id: optimizationId,
          shareId: share.id,
        });
        toast.success('Link publik dihapus permanen');
      }
      if (qrShare?.id === share.id) setQrShare(null);
      setConfirmAction(null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : type === 'revoke'
            ? 'Link gagal dicabut'
            : 'Link gagal dihapus',
      );
    }
  };

  const destructivePending = revokeShare.isPending || deleteShare.isPending;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="min-w-0 max-h-[calc(100dvh-2rem)] w-full overflow-x-hidden overflow-y-auto overscroll-contain p-4 sm:max-w-3xl sm:p-6">
          <DialogHeader className="min-w-0 pr-8">
            <DialogTitle className="flex min-w-0 items-center gap-2">
              <Link2 className="size-5 shrink-0" />
              Bagikan timetable PDF
            </DialogTitle>
            <DialogDescription>
              Kelola link snapshot untuk{' '}
              {optimizationName ?? 'hasil optimasi ini'}. URL dan QR tetap sama
              saat PDF diperbarui.
            </DialogDescription>
          </DialogHeader>

          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Kelompok halaman</Label>
              <Select
                value={basis}
                onValueChange={(value) =>
                  setBasis(value as TimetableShareBasis)
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="class">Seluruh kelas</SelectItem>
                  <SelectItem value="lecturer">Seluruh dosen</SelectItem>
                  <SelectItem value="summary">
                    Ringkasan seluruh kelas
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Tampilan kartu</Label>
              <Select
                value={variant}
                onValueChange={(value) =>
                  setVariant(value as TimetableShareVariant)
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="color">Berwarna</SelectItem>
                  <SelectItem value="plain">Putih</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {basis === 'class' ? (
            <Alert className="min-w-0 border-sky-500/40 bg-sky-500/5">
              <AlertTitle>Kode dosen ditampilkan</AlertTitle>
              <AlertDescription>
                Setiap kartu jadwal kelas menampilkan kode dosen agar pengajar
                mudah dikenali.
              </AlertDescription>
            </Alert>
          ) : basis === 'lecturer' ? (
            <Alert className="min-w-0 border-amber-500/40 bg-amber-500/5">
              <AlertTriangle className="text-amber-600" />
              <AlertTitle>Memuat seluruh dosen</AlertTitle>
              <AlertDescription>
                Satu link berisi nama dan jadwal semua dosen. Kode dosen
                ditampilkan pada setiap kartu PDF publik.
              </AlertDescription>
            </Alert>
          ) : (
            <Alert className="min-w-0 border-emerald-500/40 bg-emerald-500/5">
              <AlertTitle>Ringkasan seluruh kelas</AlertTitle>
              <AlertDescription>
                PDF A3 landscape menampilkan semua kelas dalam baris dan jadwal
                Senin sampai Sabtu dalam satu ringkasan.
              </AlertDescription>
            </Alert>
          )}

          <Button
            className="w-full sm:w-auto"
            onClick={() => void handleCreate()}
            disabled={
              createShare.isPending || !optimizationId || !!duplicateActiveShare
            }
          >
            {createShare.isPending ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Link2 className="mr-2 size-4" />
            )}
            {duplicateActiveShare
              ? 'Link kombinasi ini sudah aktif'
              : 'Buat link publik'}
          </Button>
          {duplicateActiveShare ? (
            <p className="text-xs text-muted-foreground">
              Gunakan Perbarui PDF pada link aktif untuk mempertahankan URL, QR,
              dan statistik akses.
            </p>
          ) : null}

          <section
            className="min-w-0 space-y-3"
            aria-labelledby="active-share-heading"
          >
            <div>
              <h3 id="active-share-heading" className="text-sm font-semibold">
                Link aktif
              </h3>
              <p className="text-xs text-muted-foreground">
                Link dapat disalin kembali dan PDF-nya diperbarui kapan saja.
              </p>
            </div>
            {shares.isLoading ? (
              <div className="flex items-center justify-center py-8 text-muted-foreground">
                <Loader2 className="size-5 animate-spin" />
              </div>
            ) : activeShares.length ? (
              <div className="min-w-0 space-y-3">
                {activeShares.map((share) => {
                  const isUpdating =
                    updateShare.isPending &&
                    updateShare.variables?.shareId === share.id;
                  return (
                    <article
                      key={share.id}
                      className="min-w-0 max-w-full space-y-3 rounded-xl border bg-card p-4 shadow-sm"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline">
                              {share.basis === 'class'
                                ? 'Kelas'
                                : share.basis === 'lecturer'
                                  ? 'Dosen'
                                  : 'Ringkasan Kelas'}
                            </Badge>
                            <Badge variant="outline">
                              {share.variant === 'color' ? 'Berwarna' : 'Putih'}
                            </Badge>
                            <Badge>Aktif</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            PDF diperbarui {formatDate(share.snapshotUpdatedAt)}{' '}
                            · {share.accessCount} akses · Terakhir dibuka{' '}
                            {formatDate(share.lastAccessedAt)}
                          </p>
                        </div>
                      </div>

                      {share.linkAvailable && share.path ? (
                        <code className="block min-w-0 max-w-full overflow-x-auto rounded-md border bg-muted/40 px-3 py-2 text-xs">
                          {absoluteUrl(share.path)}
                        </code>
                      ) : (
                        <Alert className="min-w-0 border-amber-500/40 bg-amber-500/5">
                          <AlertTriangle className="text-amber-600" />
                          <AlertTitle>URL dan QR tidak tersedia</AlertTitle>
                          <AlertDescription>
                            Link lama ini tetap valid dan PDF-nya masih dapat
                            diperbarui. Cabut link lalu buat link baru jika URL
                            perlu ditampilkan kembali.
                          </AlertDescription>
                        </Alert>
                      )}

                      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap">
                        {share.linkAvailable && share.path ? (
                          <>
                            <Button
                              className="w-full justify-start sm:w-auto"
                              size="sm"
                              variant="outline"
                              onClick={() => void handleCopy(share)}
                            >
                              {copiedShareId === share.id ? (
                                <Check className="size-4" />
                              ) : (
                                <Copy className="size-4" />
                              )}
                              {copiedShareId === share.id
                                ? 'Tersalin'
                                : 'Salin link'}
                            </Button>
                            <Button
                              className="w-full justify-start sm:w-auto"
                              size="sm"
                              variant="outline"
                              onClick={() => handleOpenQr(share)}
                            >
                              <QrCode className="size-4" /> Lihat QR
                            </Button>
                          </>
                        ) : null}
                        <Button
                          className="w-full justify-start sm:w-auto"
                          size="sm"
                          variant="outline"
                          onClick={() => void handleUpdate(share.id)}
                          disabled={isUpdating}
                        >
                          {isUpdating ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <RefreshCw className="size-4" />
                          )}
                          {isUpdating ? 'Memperbarui PDF…' : 'Perbarui PDF'}
                        </Button>
                        <Button
                          className="w-full justify-start sm:w-auto"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setConfirmAction({ type: 'revoke', share })
                          }
                        >
                          <ShieldOff className="size-4" /> Cabut
                        </Button>
                        <Button
                          className="w-full justify-start sm:w-auto"
                          size="sm"
                          variant="destructive"
                          onClick={() =>
                            setConfirmAction({ type: 'delete', share })
                          }
                        >
                          <Trash2 className="size-4" /> Hapus
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                Belum ada link aktif.
              </p>
            )}
          </section>

          <section
            className="min-w-0 space-y-3"
            aria-labelledby="revoked-share-heading"
          >
            <div>
              <h3 id="revoked-share-heading" className="text-sm font-semibold">
                Riwayat dicabut
              </h3>
              <p className="text-xs text-muted-foreground">
                Link yang dicabut tidak dapat dibuka lagi, tetapi metadatanya
                tetap tersimpan.
              </p>
            </div>
            {revokedShares.length ? (
              <div className="min-w-0 space-y-2">
                {revokedShares.map((share) => (
                  <article
                    key={share.id}
                    className="flex min-w-0 max-w-full flex-col gap-3 rounded-lg border bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{shareLabel(share)}</Badge>
                        <Badge variant="secondary">Dicabut</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Dibuat {formatDate(share.createdAt)} · Dicabut{' '}
                        {formatDate(share.revokedAt)} · {share.accessCount}{' '}
                        akses
                      </p>
                    </div>
                    <Button
                      className="w-full justify-start sm:w-auto"
                      size="sm"
                      variant="destructive"
                      onClick={() =>
                        setConfirmAction({ type: 'delete', share })
                      }
                    >
                      <Trash2 className="size-4" /> Hapus permanen
                    </Button>
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">
                Belum ada riwayat link dicabut.
              </p>
            )}
          </section>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!qrShare}
        onOpenChange={(nextOpen) => !nextOpen && setQrShare(null)}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] gap-0 overflow-hidden p-0 sm:max-w-lg">
          <DialogHeader className="px-5 pt-5 pb-0 sm:px-6 sm:pt-6">
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="size-5" /> QR timetable publik
            </DialogTitle>
            <DialogDescription className="max-w-md leading-relaxed">
              QR ini membuka URL yang sama dan tidak berubah saat PDF
              diperbarui.
            </DialogDescription>
          </DialogHeader>
          {qrShare ? (
            <div className="min-w-0 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
              <div className="mx-auto w-full max-w-64 overflow-hidden rounded-2xl border bg-white p-3 shadow-sm ring-1 ring-black/5">
                <QRCodeCanvas
                  ref={qrCanvasRef}
                  value={qrShare.url}
                  size={768}
                  level="M"
                  marginSize={4}
                  bgColor="#ffffff"
                  fgColor="#000000"
                  aria-label="QR Code link timetable publik"
                  style={TIMETABLE_QR_DISPLAY_STYLE}
                />
                <div className="mt-2 flex items-center justify-center gap-1.5 border-t pt-2 text-xs font-medium text-slate-700">
                  <QrCode className="size-3.5" />
                  Scan untuk membuka PDF
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Link publik
                </p>
                <div className="flex min-w-0 items-center gap-2 rounded-lg border bg-muted/30 p-1.5 pl-3">
                  <span
                    className="min-w-0 flex-1 truncate font-mono text-xs"
                    title={qrShare.url}
                  >
                    {qrShare.url}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="min-h-10 shrink-0 px-3 sm:min-h-9"
                    aria-label="Salin link timetable publik"
                    onClick={() => void copyPublicUrl(qrShare.url, qrShare.id)}
                  >
                    {copiedShareId === qrShare.id ? (
                      <Check className="size-4" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                    <span className="hidden min-[420px]:inline">
                      {copiedShareId === qrShare.id ? 'Tersalin' : 'Salin'}
                    </span>
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
          <DialogFooter className="gap-2 border-t bg-muted/30 px-5 py-4 sm:px-6">
            <Button
              className="min-h-11 w-full sm:min-h-9 sm:w-auto"
              variant="outline"
              onClick={() => setQrShare(null)}
            >
              Tutup
            </Button>
            <Button
              className="min-h-11 w-full sm:min-h-9 sm:w-auto"
              onClick={handleDownloadQr}
            >
              <Download className="size-4" /> Download QR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!confirmAction}
        onOpenChange={(nextOpen) => !nextOpen && setConfirmAction(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.type === 'revoke'
                ? 'Cabut link publik?'
                : 'Hapus link permanen?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.type === 'revoke'
                ? 'URL akan langsung menghasilkan 404. Riwayat dan statistik akses tetap tersimpan.'
                : 'Record, PDF, dan token terenkripsi akan dihapus. URL akan langsung menghasilkan 404 dan tindakan ini tidak dapat dibatalkan.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={destructivePending}>
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={destructivePending}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirmedAction();
              }}
            >
              {destructivePending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : null}
              {confirmAction?.type === 'revoke'
                ? 'Cabut link'
                : 'Hapus permanen'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
