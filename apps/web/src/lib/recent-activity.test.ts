import { describe, expect, it } from 'vitest';

import { mapRecentActivities } from './recent-activity';

describe('recent activity mapping', () => {
  it('maps auth login and logout activity to auth items', () => {
    const mapped = mapRecentActivities([
      {
        id: 'login-1',
        type: 'AUTH_LOGIN',
        description: 'Login berhasil: Admin',
        timestamp: new Date('2026-04-24T09:00:00Z'),
        metadata: {
          entityType: 'auth',
          action: 'login',
          actorName: 'Admin',
          email: 'admin@uisi.ac.id',
        },
      },
      {
        id: 'logout-1',
        type: 'AUTH_LOGOUT',
        description: 'Logout berhasil: Admin',
        timestamp: new Date('2026-04-24T09:05:00Z'),
        metadata: {
          entityType: 'auth',
          action: 'logout',
          actorName: 'Admin',
          email: 'admin@uisi.ac.id',
        },
      },
    ]);

    expect(mapped.map((activity) => activity.type)).toEqual(['auth', 'auth']);
    expect(mapped[0].detail).toBe('Login: admin@uisi.ac.id');
    expect(mapped[1].detail).toBe('Logout: admin@uisi.ac.id');
  });

  it('maps program studi activity to its own category', () => {
    const mapped = mapRecentActivities([
      {
        id: 'prodi-1',
        type: 'PROGRAM_STUDI_CREATED',
        description: 'Program Studi created: IF - Informatika',
        timestamp: new Date('2026-08-17T09:00:00Z'),
        metadata: {
          entityType: 'programStudi',
          action: 'create',
          actorName: 'Admin',
        },
      },
    ]);

    expect(mapped[0].type).toBe('programStudi');
  });
});
