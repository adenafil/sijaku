import { Injectable, NestMiddleware } from '@nestjs/common';
import { ActivityType } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';

import { DashboardService } from '../../dashboard/dashboard.service';

type ActionKind = 'created' | 'updated' | 'deleted';

@Injectable()
export class ActivityLogMiddleware implements NestMiddleware {
  constructor(private readonly dashboardService: DashboardService) {}

  use(req: Request, res: Response, next: NextFunction) {
    const candidate = this.buildLogCandidate(req);

    if (!candidate) {
      return next();
    }

    res.on('finish', () => {
      if (res.statusCode >= 400) return;

      const userId = req.session?.user?.id ?? null;

      void this.dashboardService
        .logActivity(userId, candidate.type, candidate.description, {
          resource: candidate.resource,
          action: candidate.action,
          method: req.method,
          path: req.path,
          statusCode: res.statusCode,
          ip: req.ip,
          userAgent: req.get('user-agent') ?? '',
        })
        .catch(() => undefined);
    });

    next();
  }

  private buildLogCandidate(req: Request): {
    type: ActivityType;
    description: string;
    resource: string;
    action: ActionKind;
  } | null {
    const method = req.method.toUpperCase();

    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      return null;
    }

    const resource = this.getResourceSegment(req.path);
    if (!resource || !['courses', 'lecturers', 'rooms', 'schedules'].includes(resource)) {
      return null;
    }

    if (resource === 'schedules' && this.isNonMutatingScheduleAction(req.path)) {
      return null;
    }

    const action = this.resolveActionKind(resource, method, req.path);
    const type = this.resolveActivityType(resource, action);
    if (!type) {
      return null;
    }

    const resourceName = this.humanizeResource(resource);
    return {
      type,
      resource,
      action,
      description: `${resourceName} ${action}`,
    };
  }

  private getResourceSegment(path: string) {
    const segments = path.split('/').filter(Boolean);
    if (segments.length === 0) return '';

    if (segments[0] === 'api') {
      return segments[1] ?? '';
    }

    return segments[0];
  }

  private isNonMutatingScheduleAction(path: string) {
    return path.includes('/validate-with-worker');
  }

  private resolveActionKind(resource: string, method: string, path: string): ActionKind {
    if (method === 'DELETE') return 'deleted';

    if (method === 'PUT' || method === 'PATCH') return 'updated';

    // POST
    const segments = path.split('/').filter(Boolean);
    const lastSegment = segments[segments.length - 1] ?? '';

    if (resource === 'schedules') {
      if (lastSegment === 'bulk-save-with-worker') return 'updated';
      if (lastSegment === 'bulk-create') return 'updated';
      return 'created';
    }

    const shouldTreatAsCreate = segments.length <= 1 || (segments.length === 2 && segments[0] === 'api');
    return shouldTreatAsCreate ? 'created' : 'updated';
  }

  private resolveActivityType(resource: string, action: ActionKind) {
    const map: Record<string, Record<ActionKind, ActivityType>> = {
      courses: {
        created: ActivityType.COURSE_CREATED,
        updated: ActivityType.COURSE_UPDATED,
        deleted: ActivityType.COURSE_DELETED,
      },
      lecturers: {
        created: ActivityType.LECTURER_CREATED,
        updated: ActivityType.LECTURER_UPDATED,
        deleted: ActivityType.LECTURER_DELETED,
      },
      rooms: {
        created: ActivityType.ROOM_CREATED,
        updated: ActivityType.ROOM_UPDATED,
        deleted: ActivityType.ROOM_DELETED,
      },
      schedules: {
        created: ActivityType.SCHEDULE_CREATED,
        updated: ActivityType.SCHEDULE_UPDATED,
        deleted: ActivityType.SCHEDULE_DELETED,
      },
    };

    return map[resource]?.[action] ?? null;
  }

  private humanizeResource(resource: string) {
    const map: Record<string, string> = {
      courses: 'Course',
      lecturers: 'Lecturer',
      rooms: 'Room',
      schedules: 'Schedule',
    };
    return map[resource] ?? resource;
  }
}
