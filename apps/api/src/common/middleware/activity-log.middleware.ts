import { Injectable, NestMiddleware } from '@nestjs/common';
import { prisma } from '@sijaku/database';
import type { NextFunction, Request, Response } from 'express';
import { ActivityLogService } from '../activity-log.service';
import { detectActivityRoute } from '../activity-log/activity-log-route.helper';
import { getActivityBeforeSnapshot } from '../activity-log/activity-log-snapshot.helper';
import {
  buildCourseActivityPayload,
  buildLecturerActivityPayload,
  buildProgramStudiActivityPayload,
  buildRoomActivityPayload,
} from '../activity-log/activity-log-payload.helper';
import {
  ActivityActionKind,
  ActivityBeforeSnapshot,
  SupportedActivityResource,
} from '../activity-log/activity-log.types';

/**
 * Middleware that records activity logs for supported CRUD routes.
 *
 * High-level flow:
 * 1. Inspect the incoming request and detect whether the route should be logged.
 * 2. Capture the "before" snapshot before the controller changes database data.
 * 3. Wait until the HTTP response finishes successfully.
 * 4. Fetch the "after" snapshot from the database.
 * 5. Build the final activity payload and store it through `ActivityLogService`.
 *
 * The middleware only logs successful responses (`statusCode < 400`). Failed
 * requests are ignored so activity logs reflect changes that were actually
 * committed.
 *
 * @example
 * // Example request:
 * // PATCH /courses/123
 * // body: { name: 'Algoritma Lanjut' }
 * //
 * // Simplified flow:
 * // - detect route as resource "courses" and action "update"
 * // - fetch current course data as `before`
 * // - let controller/service update the course
 * // - after response finishes with status 200, fetch updated course as `after`
 * // - build metadata describing what changed
 * // - save log entry
 */
@Injectable()
export class ActivityLogMiddleware implements NestMiddleware {
  constructor(private readonly activityLogService: ActivityLogService) {}

  /**
   * Main middleware entry point.
   *
   * If the request does not match a supported activity-log route, the request
   * passes through immediately. Otherwise, the middleware prepares a candidate
   * log entry first, then waits for the response to finish before writing the
   * final log.
   *
   * `res.on('finish')` is used so the middleware can inspect the final response
   * status and fetch the latest database state after the request has been
   * handled by the controller.
   *
   * @example
   * // For a non-supported route:
   * // GET /health
   * // -> buildLogCandidate returns null
   * // -> middleware does nothing and calls next()
   *
   * @example
   * // For a supported route:
   * // DELETE /rooms/room-1
   * // -> candidate is prepared before deletion happens
   * // -> after response status 200, final payload is built and logged
   */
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

  /**
   * Builds the initial log candidate before the request mutates the database.
   *
   * The candidate contains:
   * - `resource`: which entity is being changed, such as `courses`
   * - `action`: create, update, or delete
   * - `id`: entity identifier when available
   * - `before`: snapshot of the current database state
   *
   * For `create`, there is no existing record yet, so `before` is `null`.
   * For `update` and `delete`, the middleware fetches the current row first so
   * later it can compare old and new values.
   *
   * @example
   * // PATCH /lecturers/lec-1
   * // returns:
   * // {
   * //   resource: 'lecturers',
   * //   action: 'update',
   * //   id: 'lec-1',
   * //   before: { ...current lecturer data... }
   * // }
   */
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

  /**
   * Converts a generic candidate into a resource-specific activity payload.
   *
   * Each supported resource has its own payload builder because the fields,
   * labels, and related data included in the log are different for courses,
   * lecturers, and rooms.
   *
   * @example
   * // resource: 'courses'
   * // -> delegates to buildCourseActivity(...)
   */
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

    if (candidate.resource === 'program-studi') {
      return this.buildProgramStudiActivity(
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

  /**
   * Builds the final activity payload for course changes.
   *
   * `after` is fetched after the request finishes:
   * - `create`: find the newly inserted course using unique-ish fields from the request body
   * - `update`: reload the course by `id`
   * - `delete`: `after` is `null` because the row no longer exists
   *
   * The resulting `before` and `after` snapshots are then passed to
   * `buildCourseActivityPayload` to generate the description and metadata
   * stored in the activity log.
   *
   * @example
   * // POST /courses
   * // body: { code: 'IF101', kelas: 'A', prodiId: 'prodi-1' }
   * // -> after is queried from prisma.course.findFirst(...)
   * // -> payload is built from before=null and after=<new course>
   */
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
                  }
                : { id },
            include: {
              courseClasses: {
                include: {
                  prodi: { select: { id: true, code: true, name: true } },
                },
              },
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

  /**
   * Builds the final activity payload for lecturer changes.
   *
   * The `after` snapshot is reloaded from the database so the payload builder
   * works with the actual stored record rather than trusting request body data
   * alone.
   *
   * @example
   * // PATCH /lecturers/lec-1
   * // -> before contains old lecturer data
   * // -> after contains updated lecturer data
   * // -> payload builder computes what changed
   */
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

  /**
   * Builds the final activity payload for room changes.
   *
   * @example
   * // DELETE /rooms/room-1
   * // -> before contains existing room data
   * // -> after is null
   * // -> payload represents a delete activity
   */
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

  private async buildProgramStudiActivity(
    action: ActivityActionKind,
    before: ActivityBeforeSnapshot,
    req: Request,
    actorName: string | null,
    id?: string,
  ) {
    const requestCode = this.getBodyValue(req.body?.code)?.trim().toUpperCase();
    const after =
      action === 'delete'
        ? null
        : await prisma.programStudi.findFirst({
            where: action === 'create' ? { code: requestCode } : { id },
            select: { id: true, code: true, name: true },
            orderBy: { createdAt: 'desc' },
          });

    return buildProgramStudiActivityPayload(action, before, after, actorName);
  }

  /**
   * Returns the request body value only when it is a string.
   *
   * This is a small guard so Prisma queries are built only with the expected
   * scalar type. Non-string values become `undefined` and are ignored.
   *
   * @example
   * getBodyValue('IF101'); // 'IF101'
   * getBodyValue(123); // undefined
   * getBodyValue(null); // undefined
   */
  private getBodyValue(value: unknown) {
    return typeof value === 'string' ? value : undefined;
  }
}
