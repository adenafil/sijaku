import { createFileRoute } from '@tanstack/react-router';
import { AuthenticatedLayout } from '@/components/authenticated-layout';
import UsersPage from '@/components/users';
import { requireAdminBeforeLoad } from '@/lib/route-auth';

export const Route = createFileRoute('/users')({
  beforeLoad: ({ location }) => requireAdminBeforeLoad(location),
  component: UsersRoute,
});

function UsersRoute() {
  return (
    <AuthenticatedLayout>
      <UsersPage />
    </AuthenticatedLayout>
  );
}
