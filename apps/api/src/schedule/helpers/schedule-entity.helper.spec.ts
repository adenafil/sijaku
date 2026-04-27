import { NotFoundException } from '@nestjs/common';

import { validateScheduleEntities } from './schedule-entity.helper';

function createPrismaMock({
  course = { id: 'course-1' },
  lecturer = { id: 'lecturer-1' },
  room = { id: 'room-1' },
}: {
  course?: { id: string } | null;
  lecturer?: { id: string } | null;
  room?: { id: string } | null;
} = {}) {
  return {
    course: { findUnique: jest.fn().mockResolvedValue(course) },
    lecturer: { findUnique: jest.fn().mockResolvedValue(lecturer) },
    room: { findUnique: jest.fn().mockResolvedValue(room) },
  };
}

describe('schedule entity helper', () => {
  it('throws the same message when course is missing', async () => {
    await expect(
      validateScheduleEntities(createPrismaMock({ course: null }) as any, {
        courseId: 'course-1',
        lecturerId: 'lecturer-1',
        roomId: 'room-1',
      }),
    ).rejects.toThrow(new NotFoundException('Course with ID course-1 not found'));
  });

  it('throws the same message when lecturer is missing', async () => {
    await expect(
      validateScheduleEntities(createPrismaMock({ lecturer: null }) as any, {
        courseId: 'course-1',
        lecturerId: 'lecturer-1',
        roomId: 'room-1',
      }),
    ).rejects.toThrow(
      new NotFoundException('Lecturer with ID lecturer-1 not found'),
    );
  });

  it('throws the same message when room is missing', async () => {
    await expect(
      validateScheduleEntities(createPrismaMock({ room: null }) as any, {
        courseId: 'course-1',
        lecturerId: 'lecturer-1',
        roomId: 'room-1',
      }),
    ).rejects.toThrow(new NotFoundException('Room with ID room-1 not found'));
  });
});
