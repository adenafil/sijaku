import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { prisma } from '@sijaku/database';
import { Prisma } from '@prisma/client';
import {
  CreateScheduleDto,
  UpdateScheduleDto,
  CheckConflictDto,
  ConflictResultDto,
  ConflictDetail,
  ScheduleFiltersDto,
} from './dto/schedule.dto';

@Injectable()
export class ScheduleService {
  /**
   * Get all schedule entries with optional filters
   */
  async findAll(filters?: ScheduleFiltersDto) {
    const where: Prisma.ScheduleEntryWhereInput = {};

    if (filters?.courseId) {
      where.courseId = filters.courseId;
    }
    if (filters?.lecturerId) {
      where.lecturerId = filters.lecturerId;
    }
    if (filters?.roomId) {
      where.roomId = filters.roomId;
    }
    if (filters?.day) {
      where.day = filters.day;
    }
    if (filters?.optimizationId) {
      where.optimizationId = filters.optimizationId;
    }
    if (filters?.isOptimized !== undefined) {
      where.isOptimized = filters.isOptimized;
    }

    return prisma.scheduleEntry.findMany({
      where,
      include: {
        course: {
          include: {
            prodi: true,
            lecturers: {
              include: {
                lecturer: {
                  select: {
                    id: true,
                    code: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
        lecturer: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
        room: {
          select: {
            id: true,
            code: true,
            name: true,
            capacity: true,
          },
        },
        optimization: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
      },
      orderBy: [{ day: 'asc' }, { startSlot: 'asc' }],
    });
  }

  /**
   * Get schedule entry by ID
   */
  async findOne(id: string) {
    const schedule = await prisma.scheduleEntry.findUnique({
      where: { id },
      include: {
        course: {
          include: {
            prodi: true,
            lecturers: {
              include: {
                lecturer: true,
              },
            },
          },
        },
        lecturer: true,
        room: true,
        optimization: true,
      },
    });

    if (!schedule) {
      throw new NotFoundException(`Schedule entry with ID ${id} not found`);
    }

    return schedule;
  }

  /**
   * Get schedules by course ID
   */
  async findByCourse(courseId: string) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${courseId} not found`);
    }

    return prisma.scheduleEntry.findMany({
      where: { courseId },
      include: {
        lecturer: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
        room: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
      orderBy: [{ day: 'asc' }, { startSlot: 'asc' }],
    });
  }

  /**
   * Get schedules by lecturer ID
   */
  async findByLecturer(lecturerId: string) {
    const lecturer = await prisma.lecturer.findUnique({
      where: { id: lecturerId },
      select: { id: true },
    });

    if (!lecturer) {
      throw new NotFoundException(`Lecturer with ID ${lecturerId} not found`);
    }

    return prisma.scheduleEntry.findMany({
      where: { lecturerId },
      include: {
        course: {
          select: {
            id: true,
            code: true,
            name: true,
            kelas: true,
            prodi: {
              select: {
                name: true,
              },
            },
          },
        },
        room: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
      orderBy: [{ day: 'asc' }, { startSlot: 'asc' }],
    });
  }

  /**
   * Get schedules by room ID
   */
  async findByRoom(roomId: string) {
    const room = await prisma.room.findUnique({
      where: { id: roomId },
      select: { id: true },
    });

    if (!room) {
      throw new NotFoundException(`Room with ID ${roomId} not found`);
    }

    return prisma.scheduleEntry.findMany({
      where: { roomId },
      include: {
        course: {
          select: {
            id: true,
            code: true,
            name: true,
            kelas: true,
            prodi: {
              select: {
                name: true,
              },
            },
          },
        },
        lecturer: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
      orderBy: [{ day: 'asc' }, { startSlot: 'asc' }],
    });
  }

  /**
   * Create new schedule entry
   */
  async create(data: CreateScheduleDto) {
    // Validate course, lecturer, and room exist
    await this.validateEntities(data);

    // Check for conflicts
    const conflicts = await this.checkConflicts({
      ...data,
    });

    if (conflicts.hasConflict) {
      throw new ConflictException({
        message: 'Schedule conflicts detected',
        conflicts: conflicts.conflicts,
      });
    }

    return prisma.scheduleEntry.create({
      data: {
        courseId: data.courseId,
        lecturerId: data.lecturerId,
        roomId: data.roomId,
        day: data.day,
        startSlot: data.startSlot,
        duration: data.duration,
        isOptimized: data.isOptimized ?? false,
        isManualEdit: data.isManualEdit ?? true,
        optimizationId: data.optimizationId,
      },
      include: {
        course: {
          include: {
            prodi: true,
          },
        },
        lecturer: true,
        room: true,
      },
    });
  }

  /**
   * Update schedule entry
   */
  async update(id: string, data: UpdateScheduleDto) {
    const existing = await this.findOne(id);

    // Validate entities if provided
    if (data.courseId || data.lecturerId || data.roomId) {
      await this.validateEntities({
        courseId: data.courseId ?? existing.courseId,
        lecturerId: data.lecturerId ?? existing.lecturerId,
        roomId: data.roomId ?? existing.roomId,
      });
    }

    // Check for conflicts if time/room/lecturer changed
    if (
      data.day ||
      data.startSlot ||
      data.duration ||
      data.lecturerId ||
      data.roomId
    ) {
      const conflicts = await this.checkConflicts({
        courseId: data.courseId ?? existing.courseId,
        lecturerId: data.lecturerId ?? existing.lecturerId,
        roomId: data.roomId ?? existing.roomId,
        day: data.day ?? existing.day,
        startSlot: data.startSlot ?? existing.startSlot,
        duration: data.duration ?? existing.duration,
        excludeId: id,
      });

      if (conflicts.hasConflict) {
        throw new ConflictException({
          message: 'Schedule conflicts detected',
          conflicts: conflicts.conflicts,
        });
      }
    }

    return prisma.scheduleEntry.update({
      where: { id },
      data: {
        ...data,
        isManualEdit: true,
      },
      include: {
        course: {
          include: {
            prodi: true,
          },
        },
        lecturer: true,
        room: true,
      },
    });
  }

  /**
   * Delete schedule entry
   */
  async remove(id: string) {
    await this.findOne(id);
    return prisma.scheduleEntry.delete({ where: { id } });
  }

  /**
   * Bulk create schedule entries (for optimization results)
   */
  async bulkCreate(entries: CreateScheduleDto[]) {
    // Validate all entries first
    for (const entry of entries) {
      await this.validateEntities(entry);
    }

    // Create all entries
    const created = await prisma.$transaction(
      entries.map((entry) =>
        prisma.scheduleEntry.create({
          data: {
            courseId: entry.courseId,
            lecturerId: entry.lecturerId,
            roomId: entry.roomId,
            day: entry.day,
            startSlot: entry.startSlot,
            duration: entry.duration,
            isOptimized: entry.isOptimized ?? true,
            isManualEdit: entry.isManualEdit ?? false,
            optimizationId: entry.optimizationId,
          },
          include: {
            course: {
              select: {
                id: true,
                code: true,
                name: true,
                kelas: true,
              },
            },
            lecturer: {
              select: {
                id: true,
                code: true,
                name: true,
              },
            },
            room: {
              select: {
                id: true,
                code: true,
                name: true,
              },
            },
          },
        }),
      ),
    );

    return created;
  }

  /**
   * Clear all optimized schedules (before applying new optimization)
   */
  async clearOptimizedSchedules(optimizationId?: string) {
    const where: Prisma.ScheduleEntryWhereInput = {
      isOptimized: true,
    };

    if (optimizationId) {
      where.optimizationId = optimizationId;
    }

    return prisma.scheduleEntry.deleteMany({ where });
  }

  /**
   * Check for schedule conflicts
   */
  async checkConflicts(data: CheckConflictDto): Promise<ConflictResultDto> {
    const conflicts: ConflictDetail[] = [];
    const endSlot = data.startSlot + data.duration - 1;

    // Get course info for Prodi conflict check
    const course = await prisma.course.findUnique({
      where: { id: data.courseId },
      include: { prodi: true },
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${data.courseId} not found`);
    }

    // Check lecturer conflicts
    const lecturerConflicts = await prisma.scheduleEntry.findMany({
      where: {
        id: data.excludeId ? { not: data.excludeId } : undefined,
        lecturerId: data.lecturerId,
        day: data.day,
        AND: [
          { startSlot: { lte: endSlot } },
          {
            startSlot: {
              gte: data.startSlot,
            },
          },
        ],
      },
      include: {
        course: {
          select: {
            code: true,
            name: true,
            kelas: true,
          },
        },
        room: {
          select: {
            code: true,
            name: true,
          },
        },
      },
    });

    // Filter for actual overlap
    const actualLecturerConflicts = lecturerConflicts.filter((entry) => {
      const entryEndSlot = entry.startSlot + entry.duration - 1;
      return entry.startSlot <= endSlot && entryEndSlot >= data.startSlot;
    });

    if (actualLecturerConflicts.length > 0) {
      conflicts.push(
        ...actualLecturerConflicts.map((entry) => ({
          type: 'LECTURER' as const,
          description: `Lecturer has conflict with ${entry.course.code} - ${entry.course.name} (${entry.course.kelas}) in ${entry.room.code}`,
          conflictingEntry: entry,
        })),
      );
    }

    // Check room conflicts
    const roomConflicts = await prisma.scheduleEntry.findMany({
      where: {
        id: data.excludeId ? { not: data.excludeId } : undefined,
        roomId: data.roomId,
        day: data.day,
        AND: [
          { startSlot: { lte: endSlot } },
          {
            startSlot: {
              gte: data.startSlot,
            },
          },
        ],
      },
      include: {
        course: {
          select: {
            code: true,
            name: true,
            kelas: true,
          },
        },
        lecturer: {
          select: {
            code: true,
            name: true,
          },
        },
      },
    });

    // Filter for actual overlap
    const actualRoomConflicts = roomConflicts.filter((entry) => {
      const entryEndSlot = entry.startSlot + entry.duration - 1;
      return entry.startSlot <= endSlot && entryEndSlot >= data.startSlot;
    });

    if (actualRoomConflicts.length > 0) {
      conflicts.push(
        ...actualRoomConflicts.map((entry) => ({
          type: 'ROOM' as const,
          description: `Room has conflict with ${entry.course.code} - ${entry.course.name} (${entry.course.kelas}) taught by ${entry.lecturer.name}`,
          conflictingEntry: entry,
        })),
      );
    }

    // Check Prodi conflicts (same prodi, same class, different course)
    if (course) {
      const prodiConflicts = await prisma.scheduleEntry.findMany({
        where: {
          id: data.excludeId ? { not: data.excludeId } : undefined,
          day: data.day,
          course: {
            prodiId: course.prodiId,
            kelas: course.kelas,
            id: { not: data.courseId },
          },
          AND: [
            { startSlot: { lte: endSlot } },
            {
              startSlot: {
                gte: data.startSlot,
              },
            },
          ],
        },
        include: {
          course: {
            select: {
              code: true,
              name: true,
              kelas: true,
              prodi: {
                select: {
                  name: true,
                },
              },
            },
          },
          lecturer: {
            select: {
              code: true,
              name: true,
            },
          },
          room: {
            select: {
              code: true,
              name: true,
            },
          },
        },
      });

      // Filter for actual overlap
      const actualProdiConflicts = prodiConflicts.filter((entry) => {
        const entryEndSlot = entry.startSlot + entry.duration - 1;
        return entry.startSlot <= endSlot && entryEndSlot >= data.startSlot;
      });

      if (actualProdiConflicts.length > 0) {
        conflicts.push(
          ...actualProdiConflicts.map((entry) => ({
            type: 'PRODI' as const,
            description: `Prodi ${entry.course.prodi.name} class ${entry.course.kelas} has conflict with ${entry.course.code} - ${entry.course.name}`,
            conflictingEntry: entry,
          })),
        );
      }
    }

    return {
      hasConflict: conflicts.length > 0,
      conflicts,
    };
  }

  /**
   * Validate that course, lecturer, and room exist
   */
  private async validateEntities(data: {
    courseId: string;
    lecturerId: string;
    roomId: string;
  }) {
    const [course, lecturer, room] = await Promise.all([
      prisma.course.findUnique({
        where: { id: data.courseId },
        select: { id: true },
      }),
      prisma.lecturer.findUnique({
        where: { id: data.lecturerId },
        select: { id: true },
      }),
      prisma.room.findUnique({
        where: { id: data.roomId },
        select: { id: true },
      }),
    ]);

    if (!course) {
      throw new NotFoundException(`Course with ID ${data.courseId} not found`);
    }
    if (!lecturer) {
      throw new NotFoundException(
        `Lecturer with ID ${data.lecturerId} not found`,
      );
    }
    if (!room) {
      throw new NotFoundException(`Room with ID ${data.roomId} not found`);
    }
  }
}
