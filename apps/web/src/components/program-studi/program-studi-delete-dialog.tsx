import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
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
import {
  type ProgramStudiManagementItem,
  useDeleteProgramStudi,
} from '@/integrations/api/program-studi';

interface ProgramStudiDeleteDialogProps {
  item: ProgramStudiManagementItem | null;
  onClose: () => void;
}

export function ProgramStudiDeleteDialog({
  item,
  onClose,
}: ProgramStudiDeleteDialogProps) {
  const deleteProgramStudi = useDeleteProgramStudi();

  const handleDelete = async () => {
    if (!item) return;

    try {
      await deleteProgramStudi.mutateAsync(item.id);
      toast.success('Program Studi berhasil dihapus.');
      onClose();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Gagal menghapus Program Studi.',
      );
    }
  };

  return (
    <AlertDialog
      open={item !== null}
      onOpenChange={(open) => {
        if (!open && !deleteProgramStudi.isPending) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Hapus Program Studi?</AlertDialogTitle>
          <AlertDialogDescription>
            <strong className="text-foreground">
              {item?.code} - {item?.name}
            </strong>{' '}
            akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            onClick={onClose}
            disabled={deleteProgramStudi.isPending}
          >
            Batal
          </AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            disabled={deleteProgramStudi.isPending}
            onClick={(event) => {
              event.preventDefault();
              void handleDelete();
            }}
          >
            {deleteProgramStudi.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : null}
            Hapus
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
