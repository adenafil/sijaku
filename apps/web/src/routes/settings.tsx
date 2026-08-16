import { createFileRoute } from '@tanstack/react-router';
import { AuthenticatedLayout } from '@/components/authenticated-layout';
import SettingsPage from '@/components/settings';
import { requireAdminBeforeLoad } from '@/lib/route-auth';

export const Route = createFileRoute('/settings')({
  beforeLoad: ({ location }) => requireAdminBeforeLoad(location),
  component: SettingsRoute,
});

function SettingsRoute() {
  return (
    <AuthenticatedLayout>
      <SettingsPage />
    </AuthenticatedLayout>
  );
}
