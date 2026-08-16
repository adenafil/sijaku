import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from '@tanstack/react-router';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/app-sidebar';
import { useAuth } from '@/hooks/use-auth';
import { AlertTriangle, Loader2 } from 'lucide-react';
import {
  hasLogoutRedirectIntent,
  isAuthCheckFailedError,
} from '@/lib/auth-state';
import { buildLoginSearch, getAuthRedirectTarget } from '@/lib/route-auth';
import { logger } from '@/lib/logger';
import { useOptimizationNotifications } from '@/integrations/api/optimization/optimization-websocket.hooks';

interface AuthenticatedLayoutProps {
  children: React.ReactNode;
  defaultSidebarOpen?: boolean;
}

export function AuthenticatedLayout({
  children,
  defaultSidebarOpen = true,
}: AuthenticatedLayoutProps) {
  const { user, error, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isRedirecting, setIsRedirecting] = useState(false);

  useOptimizationNotifications();

  useEffect(() => {
    if (
      isLoading ||
      isAuthenticated ||
      isRedirecting ||
      isAuthCheckFailedError(error)
    ) {
      return;
    }

    logger.debug('[Auth] Client redirect to login from authenticated layout', {
      target: getAuthRedirectTarget(location),
      reason: hasLogoutRedirectIntent() ? 'logout' : 'expired',
    });

    setIsRedirecting(true);
    void navigate({
      to: '/login',
      search: hasLogoutRedirectIntent()
        ? buildLoginSearch()
        : buildLoginSearch(getAuthRedirectTarget(location), 'expired'),
      replace: true,
    });
  }, [error, isAuthenticated, isLoading, isRedirecting, location, navigate]);

  if (isLoading || isRedirecting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isAuthCheckFailedError(error)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
        <div className="max-w-md rounded-xl border border-border bg-card p-6 text-center shadow-sm">
          <AlertTriangle className="mx-auto mb-4 h-8 w-8 text-amber-500" />
          <h2 className="text-lg font-semibold">
            Pemeriksaan sesi gagal sementara
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Server auth tidak merespons dengan stabil. Session Anda belum
            dianggap logout. Coba muat ulang halaman beberapa saat lagi.
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <SidebarProvider defaultOpen={defaultSidebarOpen}>
      <AppSidebar user={user} />
      <SidebarInset className="bg-background min-w-0 overflow-x-hidden">
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
