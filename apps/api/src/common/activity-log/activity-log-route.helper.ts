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
export function detectActivityRoute(req: Request): DetectedActivityRoute | null {
  const method = req.method.toUpperCase();
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    return null;
  }

  const segments = req.path.split('/').filter(Boolean);
  const normalized = segments[0] === 'api' ? segments.slice(1) : segments;
  const resource = normalized[0];

  if (
    resource !== 'courses' &&
    resource !== 'lecturers' &&
    resource !== 'rooms'
  ) {
    return null;
  }

  if (normalized.length > 2) {
    return null;
  }

  if (resource === 'rooms' && normalized[1] === 'toggle-active') {
    return null;
  }

  const id = getParam(req.params.id) ?? normalized[1];
  if (method === 'POST' && normalized.length === 1) {
    return { resource, action: 'create' };
  }
  if ((method === 'PUT' || method === 'PATCH') && normalized.length === 2) {
    return { resource, action: 'update', id };
  }
  if (method === 'DELETE' && normalized.length === 2) {
    return { resource, action: 'delete', id };
  }

  return null;
}

export function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
