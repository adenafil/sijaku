import { Injectable, NestMiddleware } from '@nestjs/common';
import { prisma } from '@sijaku/database';
import { ActivityType } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { ActivityLogService } from '../activity-log.service';
import {
  buildCourseLabel,
  buildLecturerLabel,
  buildRoomLabel,
  isEmptyObject,
  pickChangedFields,
  roomTypeToReadable,
} from '../activity-log.helpers';

type SupportedResource = 'courses' | 'lecturers' | 'rooms';
type ActionKind = 'create' | 'update' | 'delete';

type Snapshot = Record<string, unknown> | null;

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
    const method = req.method.toUpperCase();
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      return null;
    }

    const resource = this.getResource(req.path);
    if (!resource) {
      return null;
    }

    const action = this.getAction(req, resource);
    if (!action) {
      return null;
    }

    return {
      resource,
      action,
      before: await this.getBeforeSnapshot(resource, req),
    };
  }

  private getResource(path: string): SupportedResource | null {
    const segments = path.split('/').filter(Boolean);
    const resource = segments[0] === 'api' ? segments[1] : segments[0];

    if (
      resource === 'courses' ||
      resource === 'lecturers' ||
      resource === 'rooms'
    ) {
      return resource;
    }

    return null;
  }

  private getAction(
    req: Request,
    resource: SupportedResource,
  ): ActionKind | null {
    const method = req.method.toUpperCase();
    const segments = req.path.split('/').filter(Boolean);
    const normalized = segments[0] === 'api' ? segments.slice(1) : segments;

    if (normalized.length > 2) {
      return null;
    }

    if (method === 'POST' && normalized.length === 1) return 'create';
    if ((method === 'PUT' || method === 'PATCH') && normalized.length === 2)
      return 'update';
    if (method === 'DELETE' && normalized.length === 2) return 'delete';

    if (resource === 'rooms' && normalized[1] === 'toggle-active') {
      return null;
    }

    return null;
  }

  private async getBeforeSnapshot(
    resource: SupportedResource,
    req: Request,
  ): Promise<Snapshot> {
    const id = this.getParam(req.params.id) ?? this.getResourceIdFromPath(req);

    if (!id || req.method.toUpperCase() === 'POST') {
      return null;
    }

    if (resource === 'courses') {
      return prisma.course.findUnique({
        where: { id },
        include: {
          prodi: { select: { id: true, code: true, name: true } },
          lecturers: {
            include: {
              lecturer: { select: { id: true, code: true, name: true } },
            },
          },
        },
      });
    }

    if (resource === 'lecturers') {
      return prisma.lecturer.findUnique({
        where: { id },
        include: {
          prodi: { select: { id: true, code: true, name: true } },
        },
      });
    }

    return prisma.room.findUnique({
      where: { id },
    });
  }

  private async finalizeCandidate(
    candidate: {
      resource: SupportedResource;
      action: ActionKind;
      before: Snapshot;
    },
    req: Request,
    actorName: string | null,
  ) {
    if (candidate.resource === 'courses') {
      return this.buildCourseActivity(
        candidate.action,
        candidate.before as any,
        req,
        actorName,
      );
    }

    if (candidate.resource === 'lecturers') {
      return this.buildLecturerActivity(
        candidate.action,
        candidate.before as any,
        req,
        actorName,
      );
    }

    return this.buildRoomActivity(
      candidate.action,
      candidate.before as any,
      req,
      actorName,
    );
  }

  private async buildCourseActivity(
    action: ActionKind,
    before: any,
    req: Request,
    actorName: string | null,
  ) {
    const id = this.getParam(req.params.id) ?? this.getResourceIdFromPath(req);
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

    const source = after ?? before;
    if (!source) return null;

    const entityLabel = buildCourseLabel(source);
    const details = {
      prodi: source.prodi?.name,
      sks: source.sks,
      lecturers:
        source.lecturers?.map((item: any) =>
          buildLecturerLabel(item.lecturer),
        ) ?? [],
    };

    const descriptionPrefix =
      action === 'create'
        ? 'Course created'
        : action === 'update'
          ? 'Course updated'
          : 'Course deleted';

    const changed =
      action === 'update' && before && after
        ? pickChangedFields(
            {
              code: before.code,
              name: before.name,
              kelas: before.kelas,
              prodi: before.prodi?.name,
              sks: before.sks,
              lecturers:
                before.lecturers?.map((item: any) =>
                  buildLecturerLabel(item.lecturer),
                ) ?? [],
            },
            {
              code: after.code,
              name: after.name,
              kelas: after.kelas,
              prodi: after.prodi?.name,
              sks: after.sks,
              lecturers:
                after.lecturers?.map((item: any) =>
                  buildLecturerLabel(item.lecturer),
                ) ?? [],
            },
            ['code', 'name', 'kelas', 'prodi', 'sks', 'lecturers'],
          )
        : { before: undefined, after: undefined };

    return {
      type:
        action === 'create'
          ? ActivityType.COURSE_CREATED
          : action === 'update'
            ? ActivityType.COURSE_UPDATED
            : ActivityType.COURSE_DELETED,
      description: `${descriptionPrefix}: ${entityLabel}`,
      metadata: {
        entityType: 'course',
        entityId: source.id,
        entityLabel,
        action,
        actorName,
        details,
        before: isEmptyObject(changed.before) ? undefined : changed.before,
        after: isEmptyObject(changed.after) ? undefined : changed.after,
      },
    };
  }

  private async buildLecturerActivity(
    action: ActionKind,
    before: any,
    req: Request,
    actorName: string | null,
  ) {
    const id = this.getParam(req.params.id) ?? this.getResourceIdFromPath(req);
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

    const source = after ?? before;
    if (!source) return null;

    const entityLabel = buildLecturerLabel(source);
    const details = {
      prodi: source.prodi?.name,
      preferredRoom: source.preferredRoom,
      maxDailyPeriods: source.maxDailyPeriods,
    };

    const changed =
      action === 'update' && before && after
        ? pickChangedFields(
            {
              code: before.code,
              name: before.name,
              prodi: before.prodi?.name,
              preferredRoom: before.preferredRoom,
              maxDailyPeriods: before.maxDailyPeriods,
            },
            {
              code: after.code,
              name: after.name,
              prodi: after.prodi?.name,
              preferredRoom: after.preferredRoom,
              maxDailyPeriods: after.maxDailyPeriods,
            },
            ['code', 'name', 'prodi', 'preferredRoom', 'maxDailyPeriods'],
          )
        : { before: undefined, after: undefined };

    return {
      type:
        action === 'create'
          ? ActivityType.LECTURER_CREATED
          : action === 'update'
            ? ActivityType.LECTURER_UPDATED
            : ActivityType.LECTURER_DELETED,
      description: `Lecturer ${action === 'create' ? 'created' : action === 'update' ? 'updated' : 'deleted'}: ${entityLabel}`,
      metadata: {
        entityType: 'lecturer',
        entityId: source.id,
        entityLabel,
        action,
        actorName,
        details,
        before: isEmptyObject(changed.before) ? undefined : changed.before,
        after: isEmptyObject(changed.after) ? undefined : changed.after,
      },
    };
  }

  private async buildRoomActivity(
    action: ActionKind,
    before: any,
    req: Request,
    actorName: string | null,
  ) {
    const id = this.getParam(req.params.id) ?? this.getResourceIdFromPath(req);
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

    const source = after ?? before;
    if (!source) return null;

    const entityLabel = buildRoomLabel(source);
    const details = {
      type: roomTypeToReadable(source.type),
      capacity: source.capacity,
    };

    const changed =
      action === 'update' && before && after
        ? pickChangedFields(
            {
              code: before.code,
              name: before.name,
              type: roomTypeToReadable(before.type),
              capacity: before.capacity,
            },
            {
              code: after.code,
              name: after.name,
              type: roomTypeToReadable(after.type),
              capacity: after.capacity,
            },
            ['code', 'name', 'type', 'capacity'],
          )
        : { before: undefined, after: undefined };

    return {
      type:
        action === 'create'
          ? ActivityType.ROOM_CREATED
          : action === 'update'
            ? ActivityType.ROOM_UPDATED
            : ActivityType.ROOM_DELETED,
      description: `Room ${action === 'create' ? 'created' : action === 'update' ? 'updated' : 'deleted'}: ${entityLabel}`,
      metadata: {
        entityType: 'room',
        entityId: source.id,
        entityLabel,
        action,
        actorName,
        details,
        before: isEmptyObject(changed.before) ? undefined : changed.before,
        after: isEmptyObject(changed.after) ? undefined : changed.after,
      },
    };
  }

  private getParam(value: string | string[] | undefined) {
    return Array.isArray(value) ? value[0] : value;
  }

  private getResourceIdFromPath(req: Request) {
    const segments = req.path.split('/').filter(Boolean);
    const normalized = segments[0] === 'api' ? segments.slice(1) : segments;
    return normalized[1];
  }

  private getBodyValue(value: unknown) {
    return typeof value === 'string' ? value : undefined;
  }
}
