import type { Request } from 'express';
import {
  ActivityActionKind,
  SupportedActivityResource,
} from './activity-log.types';

export type { ActivityActionKind, SupportedActivityResource };

export interface DetectedActivityRoute {
  resource: SupportedActivityResource;
  action: ActivityActionKind;
  id?: string;
}

/**
 * Detects audited resource routes while intentionally ignoring nested resource
 * mutations and non-CRUD utility routes such as room activation toggles.
 */
export function detectActivityRoute(
  req: Request,
): DetectedActivityRoute | null {
  // Normalize the HTTP method so comparisons are case-insensitive.
  const method = req.method.toUpperCase();
  // Ignore requests that do not mutate data.
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    return null;
  }

  // Split the request path into non-empty segments.
  const segments = req.path.split('/').filter(Boolean);
  // Remove the leading 'api' segment so '/api/courses/1' and '/courses/1'
  // are handled the same way.
  const normalized = segments[0] === 'api' ? segments.slice(1) : segments;
  // The first segment identifies the top-level resource being accessed.
  const resource = normalized[0];

  if (
    resource !== 'courses' &&
    resource !== 'lecturers' &&
    resource !== 'rooms' &&
    resource !== 'program-studi'
  ) {
    return null;
  }

  // Ignore nested routes like '/courses/1/sessions' (If it exists) and only allow:
  // '/resource' or '/resource/:id'.
  if (normalized.length > 2) {
    return null;
  }

  // Exclude non-CRUD utility routes from activity detection.
  if (resource === 'rooms' && normalized[1] === 'toggle-active') {
    return null;
  }

  // Prefer the router param id, and fall back to the second path segment.
  const id = getParam(req.params.id) ?? normalized[1];
  // POST '/resource' is treated as a create action.
  if (method === 'POST' && normalized.length === 1) {
    return { resource, action: 'create' };
  }
  // PUT/PATCH '/resource/:id' is treated as an update action.
  if ((method === 'PUT' || method === 'PATCH') && normalized.length === 2) {
    return { resource, action: 'update', id };
  }
  // DELETE '/resource/:id' is treated as a delete action.
  if (method === 'DELETE' && normalized.length === 2) {
    return { resource, action: 'delete', id };
  }

  // Nevertheless..., Any route outside the supported patterns is not audited.
  return null;
}

export function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
