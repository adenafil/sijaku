'use client'

import { Moon, Sun, Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { Separator } from '@/components/ui/separator'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useTheme } from './theme-provider'
import { CommandPalette, CommandPaletteTrigger, useCommandPalette } from './command-palette'
import { RecentActivity } from './recent-activity'
import { Badge } from '@/components/ui/badge'
import { useRecentActivity } from '@/integrations/api/dashboard/dashboard.hooks'

interface DashboardHeaderProps {
  title: string
  description?: string
}

export function DashboardHeader({ title, description }: DashboardHeaderProps) {
  // @ts-ignore
  const { setTheme, theme } = useTheme()
  const { open, setOpen } = useCommandPalette()
  const { data: recentActivityData } = useRecentActivity(1, 10)

  const recentActivities =
    recentActivityData?.activities?.map((activity) => {
      const rawType = activity.type?.toLowerCase() ?? ''

      let type: 'schedule' | 'optimization' | 'conflict' | 'add' | 'update' | 'error' =
        'update'

      if (rawType.includes('optimization')) {
        type = 'optimization'
      } else if (rawType.includes('conflict')) {
        type = 'conflict'
      } else if (rawType.includes('schedule')) {
        type = 'schedule'
      } else if (rawType.includes('created') || rawType.includes('import')) {
        type = 'add'
      } else if (
        rawType.includes('deleted') ||
        rawType.includes('updated') ||
        rawType.includes('export')
      ) {
        type = 'update'
      } else if (rawType.includes('error')) {
        type = 'error'
      }

      return {
        id: activity.id,
        type,
        message: activity.description,
        timestamp: new Date(activity.timestamp).toLocaleString('id-ID', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
      }
    }) ?? []

  const badgeCount = Math.min(recentActivityData?.pagination.total ?? 0, 99)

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
        <CommandPaletteTrigger onClick={() => setOpen(true)} />
        <CommandPalette open={open} onOpenChange={setOpen} />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative size-9">
              <Bell className="size-4" />
              <Badge variant="destructive" className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center p-0 text-[10px]">
                {badgeCount}
              </Badge>
              <span className="sr-only">Notifications</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <div className="border-b px-3 py-2">
              <p className="text-sm font-semibold">Recent Activity</p>
            </div>
            <RecentActivity variant="dropdown" maxItems={5} activities={recentActivities} />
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
