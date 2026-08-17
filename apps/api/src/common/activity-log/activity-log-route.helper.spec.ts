import { detectActivityRoute } from './activity-log-route.helper';

function req(path: string, method: string) {
  return { path, method, params: {} } as any;
}

describe('activity log route helper', () => {
  it('detects /courses/:id delete', () => {
    expect(detectActivityRoute(req('/courses/course-1', 'DELETE'))).toEqual({
      resource: 'courses',
      action: 'delete',
      id: 'course-1',
    });
  });

  it('detects /api/lecturers/:id update', () => {
    expect(
      detectActivityRoute(req('/api/lecturers/lecturer-1', 'PUT')),
    ).toEqual({
      resource: 'lecturers',
      action: 'update',
      id: 'lecturer-1',
    });
  });

  it('ignores nested course lecturer assignment paths', () => {
    expect(
      detectActivityRoute(
        req('/courses/course-1/lecturers/lecturer-1', 'DELETE'),
      ),
    ).toBeNull();
  });

  it('ignores rooms toggle-active utility route', () => {
    expect(
      detectActivityRoute(req('/rooms/toggle-active', 'PATCH')),
    ).toBeNull();
  });

  it('detects program studi management mutations', () => {
    expect(detectActivityRoute(req('/program-studi/prodi-1', 'PUT'))).toEqual({
      resource: 'program-studi',
      action: 'update',
      id: 'prodi-1',
    });
  });
});
