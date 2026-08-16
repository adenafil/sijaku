import { useDeferredValue, useState } from 'react';
import {
  KeyRound,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  UserRoundCog,
} from 'lucide-react';
import { toast } from 'sonner';
import { DashboardHeader } from '@/components/dashboard-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuth } from '@/hooks/use-auth';
import {
  type ManagedUser,
  type ManagedUserRole,
  useCreateManagedUser,
  useManagedUsers,
  useResetManagedUserPassword,
  useUpdateManagedUserRole,
  useUpdateManagedUserStatus,
} from '@/integrations/api/users';

const initialCreateForm = {
  name: '',
  email: '',
  password: '',
  role: 'user' as ManagedUserRole,
};

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search.trim());
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(initialCreateForm);
  const [resetTarget, setResetTarget] = useState<ManagedUser | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const filters = { page, pageSize: 20, search: deferredSearch || undefined };
  const { data, isLoading } = useManagedUsers(filters);
  const createUser = useCreateManagedUser();
  const updateRole = useUpdateManagedUserRole();
  const updateStatus = useUpdateManagedUserStatus();
  const resetPassword = useResetManagedUserPassword();

  const handleCreate = async () => {
    try {
      await createUser.mutateAsync(createForm);
      toast.success('User account created');
      setCreateForm(initialCreateForm);
      setCreateOpen(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to create user',
      );
    }
  };

  const handleRoleToggle = async (managedUser: ManagedUser) => {
    try {
      await updateRole.mutateAsync({
        id: managedUser.id,
        role: managedUser.role === 'admin' ? 'user' : 'admin',
      });
      toast.success('User role updated');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to update role',
      );
    }
  };

  const handleStatusToggle = async (managedUser: ManagedUser) => {
    try {
      await updateStatus.mutateAsync({
        id: managedUser.id,
        active: managedUser.banned,
        reason: managedUser.banned
          ? undefined
          : 'Deactivated from user management',
      });
      toast.success(
        managedUser.banned ? 'User reactivated' : 'User deactivated',
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to update status',
      );
    }
  };

  const handleResetPassword = async () => {
    if (!resetTarget) return;
    try {
      await resetPassword.mutateAsync({ id: resetTarget.id, newPassword });
      toast.success('Password reset and active sessions revoked');
      setResetTarget(null);
      setNewPassword('');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to reset password',
      );
    }
  };

  const isMutating =
    createUser.isPending ||
    updateRole.isPending ||
    updateStatus.isPending ||
    resetPassword.isPending;

  return (
    <>
      <DashboardHeader
        title="Users"
        description="Create operator accounts and control administrative access."
      />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full max-w-md">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                className="pl-9"
                placeholder="Search name or email"
              />
            </div>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              Create user
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserRoundCog className="size-4" />
                Managed accounts
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Sessions</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={5} className="h-24 text-center">
                          <Loader2 className="mx-auto size-5 animate-spin" />
                        </TableCell>
                      </TableRow>
                    ) : data?.data.length ? (
                      data.data.map((managedUser) => (
                        <TableRow key={managedUser.id}>
                          <TableCell>
                            <p className="font-medium">{managedUser.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {managedUser.email}
                            </p>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                managedUser.role === 'admin'
                                  ? 'default'
                                  : 'outline'
                              }
                            >
                              {managedUser.role === 'admin'
                                ? 'Admin'
                                : 'Operator'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                managedUser.banned ? 'destructive' : 'secondary'
                              }
                            >
                              {managedUser.banned ? 'Inactive' : 'Active'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {managedUser._count?.sessions ?? 0}
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isMutating}
                                onClick={() =>
                                  void handleRoleToggle(managedUser)
                                }
                              >
                                <ShieldCheck className="size-4" />
                                {managedUser.role === 'admin'
                                  ? 'Make operator'
                                  : 'Make admin'}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isMutating}
                                onClick={() => setResetTarget(managedUser)}
                              >
                                <KeyRound className="size-4" />
                                Reset
                              </Button>
                              <Button
                                size="sm"
                                variant={
                                  managedUser.banned
                                    ? 'secondary'
                                    : 'destructive'
                                }
                                disabled={
                                  isMutating ||
                                  managedUser.id === currentUser?.id
                                }
                                onClick={() =>
                                  void handleStatusToggle(managedUser)
                                }
                              >
                                {managedUser.banned
                                  ? 'Reactivate'
                                  : 'Deactivate'}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="h-24 text-center text-muted-foreground"
                        >
                          No users found.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              {data?.meta.totalPages && data.meta.totalPages > 1 ? (
                <div className="mt-4 flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    Page {data.meta.page} of {data.meta.totalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!data.meta.hasPreviousPage}
                      onClick={() => setPage((value) => Math.max(1, value - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!data.meta.hasNextPage}
                      onClick={() => setPage((value) => value + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </main>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create user</DialogTitle>
            <DialogDescription>
              Use a temporary password with at least 12 characters and send it
              through a secure channel.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="managed-user-name">Name</Label>
              <Input
                id="managed-user-name"
                value={createForm.name}
                onChange={(event) =>
                  setCreateForm((value) => ({
                    ...value,
                    name: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="managed-user-email">Email</Label>
              <Input
                id="managed-user-email"
                type="email"
                value={createForm.email}
                onChange={(event) =>
                  setCreateForm((value) => ({
                    ...value,
                    email: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="managed-user-password">Temporary password</Label>
              <Input
                id="managed-user-password"
                type="password"
                value={createForm.password}
                onChange={(event) =>
                  setCreateForm((value) => ({
                    ...value,
                    password: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select
                value={createForm.role}
                onValueChange={(role) =>
                  setCreateForm((value) => ({
                    ...value,
                    role: role as ManagedUserRole,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">Operator</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={
                createUser.isPending ||
                createForm.name.length < 2 ||
                !createForm.email ||
                createForm.password.length < 12
              }
              onClick={() => void handleCreate()}
            >
              {createUser.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : null}
              Create account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!resetTarget}
        onOpenChange={(open) => !open && setResetTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription>
              This revokes every active session for {resetTarget?.email}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="managed-user-new-password">New password</Label>
            <Input
              id="managed-user-new-password"
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button
              disabled={resetPassword.isPending || newPassword.length < 12}
              onClick={() => void handleResetPassword()}
            >
              {resetPassword.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : null}
              Reset password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
