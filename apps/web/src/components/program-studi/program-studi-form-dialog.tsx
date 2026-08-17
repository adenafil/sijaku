import { useEffect, useState } from 'react';
import { Loader2, LockKeyhole } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  programStudiDtoSchema,
  type CreateProgramStudiDto,
  type ProgramStudiManagementItem,
  useCreateProgramStudi,
  useUpdateProgramStudi,
} from '@/integrations/api/program-studi';

interface ProgramStudiFormDialogProps {
  open: boolean;
  item: ProgramStudiManagementItem | null;
  onClose: () => void;
}

type FormErrors = Partial<Record<keyof CreateProgramStudiDto, string>>;

const emptyForm: CreateProgramStudiDto = { code: '', name: '' };

export function ProgramStudiFormDialog({
  open,
  item,
  onClose,
}: ProgramStudiFormDialogProps) {
  const [form, setForm] = useState<CreateProgramStudiDto>(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const createProgramStudi = useCreateProgramStudi();
  const updateProgramStudi = useUpdateProgramStudi();
  const isEditing = item !== null;
  const isSubmitting =
    createProgramStudi.isPending || updateProgramStudi.isPending;
  const codeLocked = Boolean(
    item && (item.usage.lecturerCount > 0 || item.usage.courseClassCount > 0),
  );

  useEffect(() => {
    if (!open) return;
    setForm(item ? { code: item.code, name: item.name } : emptyForm);
    setErrors({});
  }, [item, open]);

  const handleSubmit = async () => {
    const result = programStudiDtoSchema.safeParse(form);
    if (!result.success) {
      const nextErrors: FormErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if ((field === 'code' || field === 'name') && !nextErrors[field]) {
          nextErrors[field] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    try {
      if (item) {
        await updateProgramStudi.mutateAsync({
          id: item.id,
          data: result.data,
        });
        toast.success('Program Studi berhasil diperbarui.');
      } else {
        await createProgramStudi.mutateAsync(result.data);
        toast.success('Program Studi berhasil ditambahkan.');
      }
      onClose();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Gagal menyimpan Program Studi.',
      );
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isSubmitting) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? 'Edit Program Studi' : 'Tambah Program Studi'}
          </DialogTitle>
          <DialogDescription>
            Program Studi berlaku untuk seluruh versi akademik.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-1">
          <div className="space-y-2">
            <Label htmlFor="program-studi-code">Kode</Label>
            <Input
              id="program-studi-code"
              value={form.code}
              maxLength={10}
              autoFocus={!isEditing}
              disabled={isSubmitting || codeLocked}
              aria-invalid={Boolean(errors.code)}
              aria-describedby="program-studi-code-help"
              onChange={(event) => {
                setForm((current) => ({
                  ...current,
                  code: event.target.value.toUpperCase(),
                }));
                setErrors((current) => ({ ...current, code: undefined }));
              }}
            />
            <div id="program-studi-code-help" className="text-xs">
              {errors.code ? (
                <p className="text-destructive" role="alert">
                  {errors.code}
                </p>
              ) : codeLocked ? (
                <p className="flex items-start gap-1.5 text-muted-foreground">
                  <LockKeyhole className="mt-0.5 size-3.5 shrink-0" />
                  Kode dikunci karena sudah dipakai oleh dosen atau kelas.
                </p>
              ) : (
                <p className="text-muted-foreground">
                  Maksimal 10 karakter. Gunakan huruf, angka, atau tanda hubung.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="program-studi-name">Nama</Label>
            <Input
              id="program-studi-name"
              value={form.name}
              maxLength={255}
              autoFocus={isEditing}
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.name)}
              aria-describedby="program-studi-name-help"
              onChange={(event) => {
                setForm((current) => ({
                  ...current,
                  name: event.target.value,
                }));
                setErrors((current) => ({ ...current, name: undefined }));
              }}
            />
            <p
              id="program-studi-name-help"
              className={
                errors.name
                  ? 'text-xs text-destructive'
                  : 'text-xs text-muted-foreground'
              }
              role={errors.name ? 'alert' : undefined}
            >
              {errors.name ?? 'Gunakan nama resmi Program Studi.'}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Batal
          </Button>
          <Button onClick={() => void handleSubmit()} disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
            {isEditing ? 'Simpan Perubahan' : 'Tambah Program Studi'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
