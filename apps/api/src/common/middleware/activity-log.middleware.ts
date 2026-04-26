import { Injectable, NestMiddleware } from '@nestjs/common';
import { prisma } from '@sijaku/database';
import type { NextFunction, Request, Response } from 'express';
import { ActivityLogService } from '../activity-log.service';
import { detectActivityRoute } from '../activity-log/activity-log-route.helper';
import {
  getActivityBeforeSnapshot,
} from '../activity-log/activity-log-snapshot.helper';
import {
  buildCourseActivityPayload,
  buildLecturerActivityPayload,
  buildRoomActivityPayload,
} from '../activity-log/activity-log-payload.helper';
import {
  ActivityActionKind,
  ActivityBeforeSnapshot,
  SupportedActivityResource,
} from '../activity-log/activity-log.types';

@Injectable()
export class ActivityLogMiddleware implements NestMiddleware {
  constructor(private readonly activityLogService: ActivityLogService) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const candidate = await this.buildLogCandidate(req);

    if (!candidate) {
      return next();
    }

    res.on('finish', () => {
      if (res.statusCode >= 400) return;

      const userId = req.session?.user?.id ?? null;
      const actorName = req.session?.user?.name ?? null;

      void this.finalizeCandidate(candidate, req, actorName)
        .then((payload) => {
          if (!payload) return;
          return this.activityLogService.logActivity(
            userId,
            payload.type,
            payload.description,
            payload.metadata,
          );
        })
        .catch(() => undefined);
    });

    next();
  }

  private async buildLogCandidate(req: Request) {
    const route = detectActivityRoute(req);
    if (!route) {
      return null;
    }

    return {
      resource: route.resource,
      action: route.action,
      id: route.id,
      before:
        route.action === 'create'
          ? null
          : await getActivityBeforeSnapshot(route.resource, route.id, prisma),
    };
  }

  private async finalizeCandidate(
    candidate: {
      resource: SupportedActivityResource;
      action: ActivityActionKind;
      id?: string;
      before: ActivityBeforeSnapshot;
    },
    req: Request,
    actorName: string | null,
  ) {
    if (candidate.resource === 'courses') {
      return this.buildCourseActivity(
        candidate.action,
        candidate.before,
        req,
        actorName,
        candidate.id,
      );
    }

    if (candidate.resource === 'lecturers') {
      return this.buildLecturerActivity(
        candidate.action,
        candidate.before,
        req,
        actorName,
        candidate.id,
      );
    }

    return this.buildRoomActivity(
      candidate.action,
      candidate.before,
      req,
      actorName,
      candidate.id,
    );
  }

  private async buildCourseActivity(
    action: ActivityActionKind,
    before: ActivityBeforeSnapshot,
    req: Request,
    actorName: string | null,
    id?: string,
  ) {
    const after =
      action === 'delete'
        ? null
        : await prisma.course.findFirst({
            where:
              action === 'create'
                ? {
                    code: this.getBodyValue(req.body?.code),
                    kelas: this.getBodyValue(req.body?.kelas),
                    prodiId: this.getBodyValue(req.body?.prodiId),
                  }
                : { id },
            include: {
              prodi: { select: { id: true, code: true, name: true } },
              lecturers: {
                include: {
                  lecturer: { select: { id: true, code: true, name: true } },
                },
              },
            },
            orderBy: { createdAt: 'desc' },
          });

    return buildCourseActivityPayload(action, before, after, actorName);
  }

  private async buildLecturerActivity(
    action: ActivityActionKind,
    before: ActivityBeforeSnapshot,
    req: Request,
    actorName: string | null,
    id?: string,
  ) {
    const after =
      action === 'delete'
        ? null
        : await prisma.lecturer.findFirst({
            where:
              action === 'create'
                ? { code: this.getBodyValue(req.body?.code) }
                : { id },
            include: {
              prodi: { select: { id: true, code: true, name: true } },
            },
            orderBy: { createdAt: 'desc' },
          });

    return buildLecturerActivityPayload(action, before, after, actorName);
  }

  private async buildRoomActivity(
    action: ActivityActionKind,
    before: ActivityBeforeSnapshot,
    req: Request,
    actorName: string | null,
    id?: string,
  ) {
    const after =
      action === 'delete'
        ? null
        : await prisma.room.findFirst({
            where:
              action === 'create'
                ? { code: this.getBodyValue(req.body?.code) }
                : { id },
            orderBy: { createdAt: 'desc' },
          });

    return buildRoomActivityPayload(action, before, after, actorName);
  }

  private getBodyValue(value: unknown) {
    return typeof value === 'string' ? value : undefined;
  }
}
