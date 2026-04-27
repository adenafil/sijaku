import { NotFoundException } from '@nestjs/common';
import type { prisma } from '@sijaku/database';

type ScheduleEntityClient = typeof prisma;

/**
 * Validates that the referenced course, lecturer, and room exist before a
 * schedule entry is created or moved.
 */
export async function validateScheduleEntities(
  prismaClient: ScheduleEntityClient,
  data: {
    courseId: string;
    lecturerId: string;
    roomId: string;
  },
) {
  const [course, lecturer, room] = await Promise.all([
    prismaClient.course.findUnique({
      where: { id: data.courseId },
      select: { id: true },
    }),
    prismaClient.lecturer.findUnique({
      where: { id: data.lecturerId },
      select: { id: true },
    }),
    prismaClient.room.findUnique({
      where: { id: data.roomId },
      select: { id: true },
    }),
  ]);

  if (!course) {
    throw new NotFoundException(`Course with ID ${data.courseId} not found`);
  }
  if (!lecturer) {
    throw new NotFoundException(`Lecturer with ID ${data.lecturerId} not found`);
  }
  if (!room) {
    throw new NotFoundException(`Room with ID ${data.roomId} not found`);
  }
}
