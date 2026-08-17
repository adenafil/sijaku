import { ActivityType } from '@sijaku/database';
import {
  buildCourseActivityPayload,
  buildLecturerActivityPayload,
  buildProgramStudiActivityPayload,
  buildRoomActivityPayload,
} from './activity-log-payload.helper';

describe('activity log payload helper', () => {
  it('builds course update payload with changed fields only', () => {
    const payload = buildCourseActivityPayload(
      'update',
      {
        id: 'course-1',
        code: 'IF101',
        name: 'Algoritma',
        kelas: 'A',
        sks: 3,
        prodi: { name: 'Informatika' },
        lecturers: [],
      },
      {
        id: 'course-1',
        code: 'IF101',
        name: 'Algoritma Lanjut',
        kelas: 'A',
        sks: 3,
        prodi: { name: 'Informatika' },
        lecturers: [],
      },
      'Admin',
    );

    expect(payload).toMatchObject({
      type: ActivityType.COURSE_UPDATED,
      metadata: {
        entityType: 'course',
        entityId: 'course-1',
        actorName: 'Admin',
        before: { name: 'Algoritma' },
        after: { name: 'Algoritma Lanjut' },
      },
    });
  });

  it('builds lecturer delete payload', () => {
    expect(
      buildLecturerActivityPayload(
        'delete',
        {
          id: 'lecturer-1',
          code: 'D001',
          name: 'Dosen 1',
          prodi: { name: 'Informatika' },
        },
        null,
        null,
      ),
    ).toMatchObject({
      type: ActivityType.LECTURER_DELETED,
      description: 'Lecturer deleted: D001 - Dosen 1',
    });
  });

  it('builds room create payload with readable type', () => {
    expect(
      buildRoomActivityPayload(
        'create',
        null,
        {
          id: 'room-1',
          code: 'R1',
          name: 'Room 1',
          location: 'B',
          type: 'LAB_MULTIMEDIA',
          capacity: 30,
        },
        'Admin',
      ),
    ).toMatchObject({
      type: ActivityType.ROOM_CREATED,
      metadata: {
        details: { location: 'B', type: 'Lab Multimedia', capacity: 30 },
      },
    });
  });

  it('builds program studi update payload with changed fields', () => {
    expect(
      buildProgramStudiActivityPayload(
        'update',
        { id: 'prodi-1', code: 'IF', name: 'Informatika' },
        { id: 'prodi-1', code: 'IF', name: 'Teknik Informatika' },
        'Admin',
      ),
    ).toMatchObject({
      type: ActivityType.PROGRAM_STUDI_UPDATED,
      metadata: {
        entityType: 'programStudi',
        entityId: 'prodi-1',
        actorName: 'Admin',
        before: { name: 'Informatika' },
        after: { name: 'Teknik Informatika' },
      },
    });
  });
});
