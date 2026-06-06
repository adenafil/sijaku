'use client'

import { useRef } from 'react'
import { Link } from '@tanstack/react-router'
import { Bell, Check, ChevronsUpDown, Loader2, Moon, Settings2, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { Separator } from '@/components/ui/separator'
import {
  DropdownMenu,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useTheme } from './theme-provider'
import { CommandPalette, CommandPaletteTrigger, useCommandPalette } from './command-palette'
import { RecentActivity } from './recent-activity'
import { Badge } from '@/components/ui/badge'
import { useMarkRecentActivityRead, useRecentActivity } from '@/integrations/api/dashboard/dashboard.hooks'
import { mapRecentActivities } from '@/lib/recent-activity'
import {
  useAcademicVersions,
  useActivateAcademicVersion,
  useGeneralSettings,
} from '@/integrations/api/settings'
import { cn } from '@/lib/utils'
import {
  formatSemesterTypeLabel,
  getActiveSemesterLabel,
  getActiveSemesterSummary,
} from '@/lib/academic-version'

interface DashboardHeaderProps {
  title: string
  description?: string
}

export function DashboardHeader({ title, description }: DashboardHeaderProps) {
  const { setTheme } = useTheme()
  const { open, setOpen } = useCommandPalette()
  const { data: recentActivityData } = useRecentActivity(1, 12)
  const { data: generalSettings, isLoading: isLoadingGeneralSettings } = useGeneralSettings()
  const { data: versions = [], isLoading: isLoadingVersions } = useAcademicVersions()
  const activateAcademicVersion = useActivateAcademicVersion()
  const markReadMutation = useMarkRecentActivityRead()
  const hasMarkedCurrentOpen = useRef(false)

  const recentActivities = mapRecentActivities(recentActivityData?.activities)
  const unreadCount = recentActivityData?.unreadCount ?? 0
  const badgeLabel = unreadCount > 99 ? '99+' : String(unreadCount)
  const activeVersionId = generalSettings?.activeVersionId
  const isSwitchingVersion = activateAcademicVersion.isPending
  const semesterLabel = getActiveSemesterLabel(generalSettings)
  const semesterSummary = getActiveSemesterSummary(generalSettings)

  const handleActivateVersion = async (versionId: string) => {
    if (!versionId || versionId === activeVersionId || isSwitchingVersion) return
    await activateAcademicVersion.mutateAsync(versionId)
  }

  const handleOpenChange = async (nextOpen: boolean) => {
    if (!nextOpen) {
      hasMarkedCurrentOpen.current = false
      return
    }

    if (hasMarkedCurrentOpen.current || unreadCount === 0 || markReadMutation.isPending) {
      return
    }

    hasMarkedCurrentOpen.current = true
    await markReadMutation.mutateAsync()
  }

  return (
    <header className="sticky top-0 z-50 flex min-h-14 shrink-0 items-center gap-2 border-b border-border bg-background/95 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 h-4" />
      <div className="flex flex-1 items-center gap-4">
        <div>
          <h1 className="text-lg font-semibold leading-none">{title}</h1>
          {description && (
            <p className="text-sm text-muted-foreground line-clamp-1">{description}</p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="flex h-9 min-w-0 items-center justify-between gap-2 border-border/70 bg-background/80 px-2.5 text-left md:min-w-[220px] md:gap-3 md:px-3"
              disabled={isLoadingGeneralSettings || isLoadingVersions || isSwitchingVersion}
            >
              <div className="min-w-0">
                <div className="hidden truncate text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground md:block">
                  Active Version
                </div>
                <div className="truncate text-sm font-semibold text-foreground md:max-w-[180px]">
                  <span className="md:hidden">{generalSettings?.semesterType ? formatSemesterTypeLabel(generalSettings.semesterType) : 'Versi'}</span>
                  <span className="hidden md:inline">{semesterSummary}</span>
                </div>
              </div>
              {isSwitchingVersion ? (
                <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
              ) : (
                <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel className="space-y-1">
              <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Academic Version
              </div>
              <div className="text-sm font-semibold text-foreground">{semesterLabel}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {versions.map((version) => {
              const isActive = version.id === activeVersionId

              return (
                <DropdownMenuItem
                  key={version.id}
                  className="flex items-start justify-between gap-3 py-3"
                  disabled={isSwitchingVersion}
                  onClick={() => {
                    void handleActivateVersion(version.id)
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground">{version.academicYear}</span>
                      <Badge variant="outline" className="bg-background capitalize">
                        {formatSemesterTypeLabel(version.semesterType)}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{version.pdfTitle}</p>
                  </div>
                  <span className="flex size-5 shrink-0 items-center justify-center">
                    {isActive ? <Check className="size-4 text-primary" /> : null}
                  </span>
                </DropdownMenuItem>
              )
            })}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/settings" className={cn('flex items-center gap-2')}>
                <Settings2 className="size-4" />
                Manage versions
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <CommandPaletteTrigger onClick={() => setOpen(true)} />
        <CommandPalette open={open} onOpenChange={setOpen} />
        <DropdownMenu onOpenChange={handleOpenChange}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative size-9">
              <Bell className="size-4" />
              {unreadCount > 0 ? (
                <Badge variant="destructive" className="absolute -right-1.5 -top-1 flex h-5 min-w-5 items-center justify-center px-1 text-[10px]">
                  {badgeLabel}
                </Badge>
              ) : null}
              <span className="sr-only">Notifications</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <div className="border-b px-3 py-2">
              <p className="text-sm font-semibold">Recent Activity</p>
            </div>
            <RecentActivity variant="dropdown" maxItems={6} activities={recentActivities} />
            <div className="border-t px-3 py-2 text-xs text-muted-foreground">
              Showing latest {Math.min(recentActivities.length, 6)} notifications
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-9">
              <Sun className="size-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
              <Moon className="absolute size-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
              <span className="sr-only">Toggle theme</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setTheme('light')}>
              Light
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTheme('dark')}>
              Dark
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTheme('system')}>
              System
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
