import { DayOfWeek } from '@sijaku/database';
import {
  buildScheduleCreatedActivity,
  buildScheduleDeletedActivity,
  buildScheduleUpdatedActivity,
} from './schedule-activity.helper';

describe('schedule activity helper', () => {
  const schedule = {
    id: 'schedule-1',
    day: DayOfWeek.MONDAY,
    startSlot: 1,
    duration: 2,
    optimizationId: 'opt-1',
    roomId: 'room-1',
    lecturerId: 'lecturer-1',
    course: {
      code: 'MK001',
      name: 'Algoritma',
      kelas: 'IF-1A',
    },
    room: {
      code: 'R1',
      name: 'Room 1',
    },
  };

  it('creates stable create activity descriptions and details', () => {
    const activity = buildScheduleCreatedActivity(schedule, {
      actorName: 'Admin',
    });

    expect(activity.description).toBe(
      'Schedule created: MK001 Algoritma (IF-1A) in R1 - Room 1 on Senin 07:30-09:10',
    );
    expect(activity.metadata).toMatchObject({
      entityType: 'schedule',
      entityId: 'schedule-1',
      action: 'create',
      actorName: 'Admin',
      details: {
        course: 'MK001 Algoritma (IF-1A)',
        room: 'R1 - Room 1',
        day: 'Senin',
        time: '07:30-09:10',
        optimizationId: 'opt-1',
      },
    });
  });

  it('creates stable delete activity descriptions', () => {
    expect(buildScheduleDeletedActivity(schedule).description).toBe(
      'Schedule deleted: MK001 Algoritma (IF-1A) in R1 - Room 1 on Senin 07:30-09:10',
    );
  });

  it('includes changed fields only when values changed', () => {
    const activity = buildScheduleUpdatedActivity(schedule, {
      ...schedule,
      day: DayOfWeek.TUESDAY,
      roomId: 'room-2',
      room: {
        code: 'R2',
        name: 'Room 2',
      },
    });

    expect(activity.metadata.before).toEqual({
      room: 'R1 - Room 1',
      day: 'Senin',
    });
    expect(activity.metadata.after).toEqual({
      room: 'R2 - Room 2',
      day: 'Selasa',
    });
  });
});
