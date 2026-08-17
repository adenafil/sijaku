import type { ActivityItem as DashboardActivityItem } from '@/integrations/api/dashboard/dashboard.types';
import type { ActivityItem as RecentActivityItem } from '@/components/recent-activity';

function titleCase(value: string) {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function buildSecondaryText(activity: DashboardActivityItem) {
  const actorName =
    typeof activity.metadata?.actorName === 'string'
      ? activity.metadata.actorName
      : 'System';
  const timestamp = formatRelativeTime(new Date(activity.timestamp));

  return `${actorName} • ${timestamp}`;
}

function buildDetailText(activity: DashboardActivityItem) {
  const metadata = activity.metadata ?? {};
  const before = metadata.before as Record<string, unknown> | undefined;
  const after = metadata.after as Record<string, unknown> | undefined;

  if (
    before?.day ||
    before?.time ||
    before?.room ||
    after?.day ||
    after?.time ||
    after?.room
  ) {
    const fromValue = [before?.day, before?.time, before?.room]
      .filter(Boolean)
      .join(', ');
    const toValue = [after?.day, after?.time, after?.room]
      .filter(Boolean)
      .join(', ');
    if (fromValue || toValue) {
      return `${fromValue || '-'} -> ${toValue || '-'}`;
    }
  }

  if (
    before?.academicYear ||
    before?.semesterType ||
    after?.academicYear ||
    after?.semesterType
  ) {
    const fromValue = [before?.semesterType, before?.academicYear]
      .filter(Boolean)
      .join(' ');
    const toValue = [after?.semesterType, after?.academicYear]
      .filter(Boolean)
      .join(' ');
    return `${fromValue || '-'} -> ${toValue || '-'}`;
  }

  const details = metadata.details as Record<string, unknown> | undefined;
  if (metadata.entityType === 'auth') {
    const action =
      typeof metadata.action === 'string' ? metadata.action : undefined;
    const email =
      typeof metadata.email === 'string' ? metadata.email : undefined;
    if (action && email) return `${titleCase(action)}: ${email}`;
    if (email) return email;
  }

  if (details?.summary && typeof details.summary === 'object') {
    const summary = details.summary as Record<string, unknown>;
    const parts = Object.entries(summary)
      .filter(([, value]) => typeof value === 'number' && value > 0)
      .map(([key, value]) => `${value} ${key}`);
    if (parts.length > 0) {
      return parts.join(', ');
    }
  }

  if (metadata.entityType === 'optimization') {
    const failureCode = details?.failureCode;
    const unplacedCount = details?.unplacedCount;
    if (
      failureCode === 'INITIAL_SOLUTION_INFEASIBLE' &&
      typeof unplacedCount === 'number'
    ) {
      return `${unplacedCount} kelas tidak dapat ditempatkan`;
    }
  }

  if (metadata.entityType === 'user') {
    const role = typeof details?.role === 'string' ? details.role : undefined;
    const before =
      typeof details?.before === 'string' ? details.before : undefined;
    const after =
      typeof details?.after === 'string' ? details.after : undefined;
    if (before && after) return `${titleCase(before)} -> ${titleCase(after)}`;
    if (role) return `Role: ${titleCase(role)}`;
  }

  return undefined;
}

function mapType(
  rawType: string,
  metadata?: Record<string, unknown>,
): RecentActivityItem['type'] {
  const entityType = metadata?.entityType;
  if (entityType === 'optimization') return 'optimization';
  if (entityType === 'schedule') return 'schedule';
  if (entityType === 'course') return 'course';
  if (entityType === 'lecturer') return 'lecturer';
  if (entityType === 'room') return 'room';
  if (entityType === 'programStudi') return 'programStudi';
  if (entityType === 'settings') return 'settings';
  if (entityType === 'auth') return 'auth';
  if (entityType === 'user') return 'auth';
  if (
    rawType.toLowerCase().includes('error') ||
    rawType.toLowerCase().includes('failed')
  )
    return 'error';
  return 'system';
}

export function mapRecentActivities(
  activities?: DashboardActivityItem[],
): RecentActivityItem[] {
  return (
    activities?.map((activity) => ({
      id: activity.id,
      type: mapType(activity.type, activity.metadata),
      title: activity.description || titleCase(activity.type),
      subtitle: buildSecondaryText(activity),
      detail: buildDetailText(activity),
    })) ?? []
  );
}

function formatRelativeTime(date: Date) {
  const diffMs = date.getTime() - Date.now();
  const diffMinutes = Math.round(diffMs / 60000);
  const formatter = new Intl.RelativeTimeFormat('id-ID', { numeric: 'auto' });

  if (Math.abs(diffMinutes) < 60) {
    return formatter.format(diffMinutes, 'minute');
  }

  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) {
    return formatter.format(diffHours, 'hour');
  }

  const diffDays = Math.round(diffHours / 24);
  return formatter.format(diffDays, 'day');
}
