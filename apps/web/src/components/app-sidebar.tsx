import {
  LayoutDashboard,
  BookOpen,
  Users,
  Building2,
  Settings,
  Activity,
  Sparkles,
  GraduationCap,
  LogOut,
  CalendarRange,
  Check,
  ChevronsUpDown,
  Loader2,
  Settings2,
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar';
import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  clearLogoutRedirectIntent,
  markLogoutRedirectIntent,
} from '@/lib/auth-state';
import { buildLoginSearch } from '@/lib/route-auth';
import { useAuth } from '@/hooks/use-auth';
import {
  useAcademicVersions,
  useActivateAcademicVersion,
  useGeneralSettings,
} from '@/integrations/api/settings';
import {
  formatSemesterTypeLabel,
  getActiveSemesterLabel,
  getActiveSemesterSummary,
} from '@/lib/academic-version';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import type { User } from '@/integrations/auth/auth.types';

const mainNavItems = [
  {
    title: 'Dashboard',
    icon: LayoutDashboard,
    href: '/dashboard',
  },
  {
    title: 'Optimization',
    icon: Sparkles,
    href: '/optimization',
  },
];

const masterDataItems = [
  {
    title: 'Courses',
    icon: BookOpen,
    href: '/courses',
    adminOnly: false,
  },
  {
    title: 'Lecturers',
    icon: Users,
    href: '/lecturers',
    adminOnly: false,
  },
  {
    title: 'Rooms',
    icon: Building2,
    href: '/rooms',
    adminOnly: false,
  },
  {
    title: 'Program Studi',
    icon: GraduationCap,
    href: '/program-studi',
    adminOnly: true,
  },
];

const systemItems = [
  {
    title: 'Monitor',
    icon: Activity,
    href: '/monitor',
  },
  {
    title: 'Settings',
    icon: Settings,
    href: '/settings',
  },
  {
    title: 'Users',
    icon: Users,
    href: '/users',
  },
];

interface AppSidebarProps {
  user?: User | null;
}

export function AppSidebar({ user }: AppSidebarProps) {
  const location = useLocation();
  const pathname = location.pathname;
  const navigate = useNavigate();
  const { signOut, isSigningOut } = useAuth();
  const { data: generalSettings } = useGeneralSettings();
  const { data: versions = [], isLoading: isLoadingVersions } =
    useAcademicVersions();
  const activateAcademicVersion = useActivateAcademicVersion();
  const { isMobile, setOpenMobile } = useSidebar();
  const activeVersionId = generalSettings?.activeVersionId;
  const isAdmin = user?.role === 'admin';
  const isSwitchingVersion = activateAcademicVersion.isPending;
  const activeSemesterLabel = getActiveSemesterLabel(generalSettings);
  const activeSemesterSummary = getActiveSemesterSummary(generalSettings);

  const handleActivateVersion = async (versionId: string) => {
    if (!versionId || versionId === activeVersionId || isSwitchingVersion)
      return;
    await activateAcademicVersion.mutateAsync(versionId);
  };

  const handleLogout = async () => {
    try {
      if (isMobile) {
        setOpenMobile(false);
      }
      markLogoutRedirectIntent();
      await signOut();
      toast.success('Berhasil logout');
      navigate({ to: '/login', search: buildLoginSearch(), replace: true });
    } catch {
      clearLogoutRedirectIntent();
      toast.error('Gagal logout');
    }
  };

  // Get user initials
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const userInitials = user?.name ? getInitials(user.name) : 'U';
  const userName = user?.name || 'User';
  const userEmail = user?.email || 'user@example.com';

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="SIJAKU">
              <Link
                to="/dashboard"
                className="group-data-[collapsible=icon]:justify-center"
              >
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <GraduationCap className="size-5" />
                </div>
                <div className="flex flex-col gap-0.5 leading-none group-data-[collapsible=icon]:hidden">
                  <span className="font-semibold">SIJAKU</span>
                  <span className="text-xs text-muted-foreground">
                    Sistem Penjadwalan Kuliah
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNavItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === item.href}
                    tooltip={item.title}
                  >
                    <Link to={item.href}>
                      <item.icon className="size-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Master Data</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {masterDataItems
                .filter((item) => !item.adminOnly || isAdmin)
                .map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname === item.href}
                      tooltip={item.title}
                    >
                      <Link to={item.href}>
                        <item.icon className="size-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>System</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {systemItems
                .filter((item) => isAdmin || item.href === '/monitor')
                .map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname === item.href}
                      tooltip={item.title}
                    >
                      <Link to={item.href}>
                        <item.icon className="size-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={() => {
                    void handleLogout();
                  }}
                  disabled={isSigningOut}
                  tooltip="Logout"
                >
                  <LogOut className="size-4" />
                  <span>{isSigningOut ? 'Logging out...' : 'Logout'}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            {isMobile ? (
              <SidebarMenuButton
                asChild
                size="lg"
                tooltip={activeSemesterLabel}
                className="group-data-[collapsible=icon]:justify-center"
              >
                {isAdmin ? (
                  <Link to="/settings">
                    <div className="flex size-8 items-center justify-center rounded-lg border border-sidebar-border/80 bg-sidebar-accent/30 text-sidebar-foreground">
                      <CalendarRange className="size-4" />
                    </div>
                    <div className="flex min-w-0 flex-col gap-0.5 leading-none group-data-[collapsible=icon]:hidden">
                      <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-sidebar-foreground/60">
                        Active Version
                      </span>
                      <span className="truncate text-sm font-semibold text-sidebar-foreground">
                        {activeSemesterSummary}
                      </span>
                    </div>
                  </Link>
                ) : (
                  <div className="flex w-full items-center gap-2">
                    <div className="flex size-8 items-center justify-center rounded-lg border border-sidebar-border/80 bg-sidebar-accent/30 text-sidebar-foreground">
                      <CalendarRange className="size-4" />
                    </div>
                    <div className="flex min-w-0 flex-col gap-0.5 leading-none group-data-[collapsible=icon]:hidden">
                      <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-sidebar-foreground/60">
                        Active Version
                      </span>
                      <span className="truncate text-sm font-semibold text-sidebar-foreground">
                        {activeSemesterSummary}
                      </span>
                    </div>
                  </div>
                )}
              </SidebarMenuButton>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <SidebarMenuButton
                    size="lg"
                    tooltip={activeSemesterLabel}
                    className="group-data-[collapsible=icon]:justify-center"
                    disabled={isLoadingVersions || isSwitchingVersion}
                  >
                    <div className="flex size-8 items-center justify-center rounded-lg border border-sidebar-border/80 bg-sidebar-accent/30 text-sidebar-foreground">
                      <CalendarRange className="size-4" />
                    </div>
                    <div className="flex min-w-0 flex-1 items-center gap-2 leading-none group-data-[collapsible=icon]:hidden">
                      <div className="min-w-0 flex-1 flex-col gap-0.5">
                        <span className="block text-[11px] font-medium uppercase tracking-[0.18em] text-sidebar-foreground/60">
                          Active Version
                        </span>
                        <span className="block truncate text-sm font-semibold text-sidebar-foreground">
                          {activeSemesterSummary}
                        </span>
                      </div>
                      {isSwitchingVersion ? (
                        <Loader2 className="size-4 shrink-0 animate-spin text-sidebar-foreground/70" />
                      ) : (
                        <ChevronsUpDown className="size-4 shrink-0 text-sidebar-foreground/70" />
                      )}
                    </div>
                  </SidebarMenuButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-80">
                  <DropdownMenuLabel className="space-y-1">
                    <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                      Academic Version
                    </div>
                    <div className="text-sm font-semibold text-foreground">
                      {activeSemesterLabel}
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {versions.map((version) => {
                    const isActive = version.id === activeVersionId;

                    return (
                      <DropdownMenuItem
                        key={version.id}
                        className="flex items-start justify-between gap-3 py-3"
                        disabled={isSwitchingVersion || !isAdmin}
                        onClick={() => {
                          void handleActivateVersion(version.id);
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-foreground">
                              {version.academicYear}
                            </span>
                            <Badge
                              variant="outline"
                              className="bg-background capitalize"
                            >
                              {formatSemesterTypeLabel(version.semesterType)}
                            </Badge>
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {version.pdfTitle}
                          </p>
                        </div>
                        <span className="flex size-5 shrink-0 items-center justify-center">
                          {isActive ? (
                            <Check className="size-4 text-primary" />
                          ) : null}
                        </span>
                      </DropdownMenuItem>
                    );
                  })}
                  {isAdmin ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link
                          to="/settings"
                          className={cn('flex items-center gap-2')}
                        >
                          <Settings2 className="size-4" />
                          Manage versions
                        </Link>
                      </DropdownMenuItem>
                    </>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </SidebarMenuItem>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  tooltip="Profile"
                  className="group-data-[collapsible=icon]:justify-center"
                >
                  <div className="flex size-8 items-center justify-center rounded-full bg-muted text-muted-foreground text-xs font-medium">
                    {userInitials}
                  </div>
                  <div className="flex flex-col gap-0.5 leading-none group-data-[collapsible=icon]:hidden">
                    <span className="text-sm font-medium">{userName}</span>
                    <span className="text-xs text-muted-foreground">
                      {userEmail}
                    </span>
                  </div>
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-[--radix-dropdown-menu-trigger-width] min-w-44"
              >
                <DropdownMenuItem
                  onClick={() => {
                    void handleLogout();
                  }}
                  disabled={isSigningOut}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>{isSigningOut ? 'Logging out...' : 'Logout'}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
