import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ActivityType, Prisma, prisma } from '@sijaku/database';
import { auth } from '../auth/auth';
import { ActivityLogService } from '../common/activity-log.service';
import type {
  CreateManagedUserDto,
  ListUsersQueryDto,
  UserRole,
} from './dto/users.dto';

type Actor = { id: string; name: string; headers: Headers };

@Injectable()
export class UsersService {
  constructor(private readonly activityLogService: ActivityLogService) {}

  async list(query: ListUsersQueryDto) {
    const where: Prisma.UserWhereInput = {};
    if (query.search) {
      where.OR = [
        { name: { contains: query.search } },
        { email: { contains: query.search } },
      ];
    }
    if (query.role) where.role = query.role;
    if (query.status) where.banned = query.status === 'inactive';

    const skip = (query.page - 1) * query.pageSize;
    const [data, totalItems] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          emailVerified: true,
          role: true,
          banned: true,
          banReason: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { sessions: true } },
        },
        orderBy: [{ role: 'asc' }, { name: 'asc' }],
        skip,
        take: query.pageSize,
      }),
      prisma.user.count({ where }),
    ]);

    const totalPages = Math.ceil(totalItems / query.pageSize);
    return {
      data,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        totalItems,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPreviousPage: query.page > 1,
      },
    };
  }

  async create(dto: CreateManagedUserDto, actor: Actor) {
    const existing = await prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
      select: { id: true },
    });
    if (existing) throw new ConflictException('Email is already registered');

    const created = await auth.api.createUser({
      headers: actor.headers,
      body: {
        name: dto.name.trim(),
        email: dto.email.toLowerCase(),
        password: dto.password,
      },
    });

    const user = await prisma.user.update({
      where: { id: created.user.id },
      data: { role: dto.role },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        role: true,
        banned: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await this.log(
      actor,
      ActivityType.USER_CREATED,
      `User created: ${user.email}`,
      user.id,
      { role: user.role },
    );
    return user;
  }

  async updateRole(userId: string, role: UserRole, actor: Actor) {
    const user = await this.getUser(userId);
    if (user.role === 'admin' && role !== 'admin') {
      await this.assertAnotherActiveAdmin(userId);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.user.update({
        where: { id: userId },
        data: { role },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          banned: true,
          updatedAt: true,
        },
      });
      await tx.session.deleteMany({ where: { userId } });
      return next;
    });

    await this.log(
      actor,
      ActivityType.USER_ROLE_UPDATED,
      `User role updated: ${updated.email}`,
      userId,
      { before: user.role, after: role },
    );
    return updated;
  }

  async updateStatus(
    userId: string,
    active: boolean,
    reason: string | undefined,
    actor: Actor,
  ) {
    const user = await this.getUser(userId);
    if (!active && actor.id === userId) {
      throw new BadRequestException('You cannot deactivate your own account');
    }
    if (!active && user.role === 'admin') {
      await this.assertAnotherActiveAdmin(userId);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.user.update({
        where: { id: userId },
        data: {
          banned: !active,
          banReason: active ? null : reason?.trim() || 'Deactivated by admin',
          banExpires: null,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          banned: true,
          banReason: true,
          updatedAt: true,
        },
      });
      if (!active) await tx.session.deleteMany({ where: { userId } });
      return next;
    });

    await this.log(
      actor,
      active ? ActivityType.USER_REACTIVATED : ActivityType.USER_DEACTIVATED,
      `${active ? 'User reactivated' : 'User deactivated'}: ${updated.email}`,
      userId,
      { reason: updated.banReason },
    );
    return updated;
  }

  async resetPassword(userId: string, newPassword: string, actor: Actor) {
    const user = await this.getUser(userId);
    await auth.api.setUserPassword({
      headers: actor.headers,
      body: { userId, newPassword },
    });
    await prisma.session.deleteMany({ where: { userId } });

    await this.log(
      actor,
      ActivityType.USER_PASSWORD_RESET,
      `User password reset: ${user.email}`,
      userId,
    );
    return { success: true };
  }

  private async getUser(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true, banned: true },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private async assertAnotherActiveAdmin(excludedUserId: string) {
    const count = await prisma.user.count({
      where: { id: { not: excludedUserId }, role: 'admin', banned: false },
    });
    if (count === 0) {
      throw new ConflictException('At least one active admin must remain');
    }
  }

  private async log(
    actor: Actor,
    type: ActivityType,
    description: string,
    entityId: string,
    details?: Record<string, unknown>,
  ) {
    await this.activityLogService.logActivity(actor.id, type, description, {
      entityType: 'user',
      entityId,
      actorName: actor.name,
      details,
    });
  }
}
