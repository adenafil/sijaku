import { createFileRoute } from '@tanstack/react-router';
import { AuthenticatedLayout } from '@/components/authenticated-layout';
import ProgramStudiPage from '@/components/program-studi';
import { requireAdminBeforeLoad } from '@/lib/route-auth';

export const Route = createFileRoute('/program-studi')({
  beforeLoad: ({ location }) => requireAdminBeforeLoad(location),
  component: ProgramStudiRoute,
});

function ProgramStudiRoute() {
  return (
    <AuthenticatedLayout>
      <ProgramStudiPage />
    </AuthenticatedLayout>
  );
}
