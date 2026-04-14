import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from '@tanstack/react-router';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/app-sidebar';
import { useAuth } from '@/hooks/use-auth';
import { Loader2 } from 'lucide-react';
import { hasLogoutRedirectIntent } from '@/lib/auth-state';
import { buildLoginSearch, getAuthRedirectTarget } from '@/lib/route-auth';

interface AuthenticatedLayoutProps {
  children: React.ReactNode;
  defaultSidebarOpen?: boolean;
}

export function AuthenticatedLayout({
  children,
  defaultSidebarOpen = true,
}: AuthenticatedLayoutProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isRedirecting, setIsRedirecting] = useState(false);

  useEffect(() => {
    if (isLoading || isAuthenticated || isRedirecting) {
      return;
    }

    setIsRedirecting(true);
    void navigate({
      to: '/login',
      search: hasLogoutRedirectIntent()
        ? buildLoginSearch()
        : buildLoginSearch(getAuthRedirectTarget(location), 'expired'),
      replace: true,
    });
  }, [isAuthenticated, isLoading, isRedirecting, location, navigate]);

  if (isLoading || isRedirecting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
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
