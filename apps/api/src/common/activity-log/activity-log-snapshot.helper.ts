import { SupportedActivityResource } from './activity-log.types';

export async function getActivityBeforeSnapshot(
  resource: SupportedActivityResource,
  id: string | undefined,
  prismaClient: typeof import('@sijaku/database').prisma,
) {
  if (!id) {
    return null;
  }

  if (resource === 'courses') {
    return prismaClient.course.findUnique({
      where: { id },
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
    });
  }

  if (resource === 'lecturers') {
    return prismaClient.lecturer.findUnique({
      where: { id },
      include: {
        prodi: { select: { id: true, code: true, name: true } },
      },
    });
  }

  if (resource === 'program-studi') {
    return prismaClient.programStudi.findUnique({
      where: { id },
      select: { id: true, code: true, name: true },
    });
  }

  return prismaClient.room.findUnique({
    where: { id },
  });
}
