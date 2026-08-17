import {
  Calendar,
  Check,
  AlertTriangle,
  RefreshCw,
  BookOpen,
  UserRound,
  DoorOpen,
  Settings2,
  BellRing,
  ShieldCheck,
  GraduationCap,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';

export interface ActivityItem {
  id: string;
  type:
    | 'schedule'
    | 'optimization'
    | 'course'
    | 'lecturer'
    | 'room'
    | 'programStudi'
    | 'settings'
    | 'auth'
    | 'system'
    | 'error';
  title: string;
  subtitle: string;
  detail?: string;
}

const getActivityIcon = (type: ActivityItem['type']) => {
  switch (type) {
    case 'schedule':
      return <Calendar className="size-4 text-chart-1" />;
    case 'optimization':
      return <RefreshCw className="size-4 text-chart-2" />;
    case 'course':
      return <BookOpen className="size-4 text-chart-3" />;
    case 'lecturer':
      return <UserRound className="size-4 text-chart-4" />;
    case 'room':
      return <DoorOpen className="size-4 text-chart-5" />;
    case 'programStudi':
      return <GraduationCap className="size-4 text-chart-1" />;
    case 'settings':
      return <Settings2 className="size-4 text-chart-2" />;
    case 'auth':
      return <ShieldCheck className="size-4 text-chart-4" />;
    case 'system':
      return <BellRing className="size-4 text-chart-3" />;
    case 'error':
      return <AlertTriangle className="size-4 text-destructive" />;
    default:
      return <Check className="size-4 text-chart-3" />;
  }
};

interface RecentActivityProps {
  activities?: ActivityItem[];
  maxItems?: number;
  variant?: 'card' | 'dropdown';
}

export function RecentActivity({
  activities,
  maxItems,
  variant = 'card',
}: RecentActivityProps) {
  const source = activities ?? [];
  const displayedActivities = maxItems ? source.slice(0, maxItems) : source;

  const content = (
    <div className="space-y-3 sm:space-y-4">
      {displayedActivities.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted-foreground sm:text-sm">
          No recent activity yet.
        </p>
      ) : (
        displayedActivities.map((activity) => (
          <div key={activity.id} className="flex items-start gap-2 sm:gap-3">
            <div className="mt-0.5 flex size-7 sm:size-8 shrink-0 items-center justify-center rounded-full bg-muted">
              {getActivityIcon(activity.type)}
            </div>
            <div className="flex-1 min-w-0 space-y-0.5 sm:space-y-1">
              <p className="text-xs sm:text-sm leading-snug break-words">
                {activity.title}
              </p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">
                {activity.subtitle}
              </p>
              {activity.detail ? (
                <p className="text-[10px] sm:text-xs text-muted-foreground/90 break-words">
                  {activity.detail}
                </p>
              ) : null}
            </div>
          </div>
        ))
      )}
    </div>
  );

  if (variant === 'dropdown') {
    return (
      <div className="py-2">
        <ScrollArea className="h-[320px]">
          <div className="px-2">{content}</div>
        </ScrollArea>
      </div>
    );
  }

  return (
    <Card className="bg-card overflow-hidden">
      <CardHeader className="space-y-2">
        <CardTitle className="text-base sm:text-lg truncate">
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent className="px-2 sm:px-6">
        <ScrollArea className="h-[250px] sm:h-[300px] pr-2 sm:pr-4">
          {content}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
