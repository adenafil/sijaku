import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma, SemesterType, prisma } from '@sijaku/database';
import { initAuth } from '../auth/auth';
import type { CurrentUserType } from '../auth/decorators/current-user.decorator';
import { DEFAULT_PROGRAM_STUDIS } from './initial-setup.constants';
import {
  ClaimInitialAdminDto,
  CompleteInitialSetupDto,
} from './dto/initial-setup.dto';

const GENERAL_SETTINGS_ID = 'general';
const CLAIM_TIMEOUT_MS = 5 * 60 * 1000;

@Injectable()
export class InitialSetupService {
  async getStatus() {
    const [settings, adminCount] = await Promise.all([
      prisma.appSetting.findUnique({ where: { id: GENERAL_SETTINGS_ID } }),
      prisma.user.count({ where: { role: 'admin' } }),
    ]);

    const completed = Boolean(settings?.setupCompletedAt);
    const claimed = adminCount > 0;

    return {
      phase: completed ? 'COMPLETED' : claimed ? 'IN_PROGRESS' : 'UNCLAIMED',
      requiresAuthentication: !completed && adminCount > 0,
      templateProgramStudis: completed ? [] : DEFAULT_PROGRAM_STUDIS,
    } as const;
  }

  async claimAdmin(dto: ClaimInitialAdminDto) {
    if ((await prisma.user.count()) > 0) {
      throw new ConflictException({
        code: 'INITIAL_SETUP_ALREADY_CLAIMED',
        message: 'Initial setup has already been claimed',
      });
    }

    const staleBefore = new Date(Date.now() - CLAIM_TIMEOUT_MS);
    const claimedAt = new Date();
    const claimed = await prisma.appSetting.updateMany({
      where: {
        id: GENERAL_SETTINGS_ID,
        setupCompletedAt: null,
        OR: [
          { setupClaimedAt: null },
          { setupClaimedAt: { lt: staleBefore } },
        ],
      },
      data: {
        setupClaimedAt: claimedAt,
        publicRegistrationEnabled: false,
      },
    });

    if (claimed.count !== 1) {
      throw new ConflictException({
        code: 'INITIAL_SETUP_ALREADY_CLAIMED',
        message: 'Initial setup has already been claimed',
      });
    }

    let createdUserId: string | null = null;
    try {
      if ((await prisma.user.count()) > 0) {
        throw new ConflictException({
          code: 'INITIAL_SETUP_ALREADY_CLAIMED',
          message: 'Initial setup has already been claimed',
        });
      }

      const auth = await initAuth();
      const result = await auth.api.signUpEmail({
        body: {
          name: dto.name,
          email: dto.email,
          password: dto.password,
        },
        returnHeaders: true,
      });
      createdUserId = result.response.user.id;

      await prisma.user.update({
        where: { id: createdUserId },
        data: { role: 'admin', emailVerified: true },
      });

      await prisma.session.deleteMany({ where: { userId: createdUserId } });
      const signedIn = await auth.api.signInEmail({
        body: { email: dto.email, password: dto.password },
        returnHeaders: true,
      });

      return {
        headers: signedIn.headers,
        user: {
          id: signedIn.response.user.id,
          name: signedIn.response.user.name,
          email: signedIn.response.user.email,
          role: 'admin',
        },
      };
    } catch (error) {
      if (createdUserId) {
        await prisma.user.delete({ where: { id: createdUserId } }).catch(() => undefined);
      }
      await prisma.appSetting.updateMany({
        where: { id: GENERAL_SETTINGS_ID, setupClaimedAt: claimedAt },
        data: { setupClaimedAt: null },
      });
      throw error;
    }
  }

  async complete(dto: CompleteInitialSetupDto, user: CurrentUserType) {
    this.validateAcademicYear(dto.academicYear);

    const duplicateCodes = this.findDuplicateCodes(dto.programStudis.map((item) => item.code));
    if (duplicateCodes.length > 0) {
      throw new BadRequestException({
        code: 'DUPLICATE_PROGRAM_STUDI_CODES',
        message: `Duplicate Program Studi codes: ${duplicateCodes.join(', ')}`,
      });
    }

    return prisma.$transaction(async (tx) => {
      const settings = await tx.appSetting.findUnique({
        where: { id: GENERAL_SETTINGS_ID },
      });
      if (!settings) {
        throw new ConflictException({
          code: 'INITIAL_SETUP_UNAVAILABLE',
          message: 'Initial setup settings are unavailable',
        });
      }
      if (settings.setupCompletedAt) {
        throw new ConflictException({
          code: 'INITIAL_SETUP_ALREADY_COMPLETED',
          message: 'Initial setup has already been completed',
        });
      }

      const requestedCodes = dto.programStudis.map((item) => item.code);
      const omittedInUse = await tx.programStudi.findMany({
        where: {
          code: { notIn: requestedCodes },
          OR: [{ lecturers: { some: {} } }, { courseClasses: { some: {} } }],
        },
        select: { code: true },
      });
      if (omittedInUse.length > 0) {
        throw new ConflictException({
          code: 'PROGRAM_STUDI_IN_USE',
          message: `Program Studi in use cannot be removed: ${omittedInUse.map((item) => item.code).join(', ')}`,
        });
      }

      await tx.programStudi.deleteMany({ where: { code: { notIn: requestedCodes } } });
      for (const item of dto.programStudis) {
        await tx.programStudi.upsert({
          where: { code: item.code },
          create: { ...item, createdBy: user.id, updatedBy: user.id },
          update: { name: item.name, updatedBy: user.id },
        });
      }

      await tx.academicVersion.updateMany({ data: { isActive: false } });
      const requestedVersion = await tx.academicVersion.findUnique({
        where: {
          academicYear_semesterType: {
            academicYear: dto.academicYear,
            semesterType: dto.semesterType,
          },
        },
      });
      const activeVersionId = requestedVersion?.id ?? settings.activeVersionId;

      if (requestedVersion) {
        await tx.academicVersion.update({
          where: { id: requestedVersion.id },
          data: { isActive: true },
        });
      } else {
        await tx.academicVersion.update({
          where: { id: settings.activeVersionId },
          data: {
            academicYear: dto.academicYear,
            semesterType: dto.semesterType,
            isActive: true,
          },
        });
      }

      await tx.appSetting.update({
        where: { id: GENERAL_SETTINGS_ID },
        data: {
          activeVersionId,
          setupCompletedAt: new Date(),
          publicRegistrationEnabled: false,
        },
      });

      return {
        setupCompleted: true,
        academicYear: dto.academicYear,
        semesterType: dto.semesterType,
        programStudiCount: dto.programStudis.length,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  private validateAcademicYear(value: string) {
    const [start, end] = value.split('/').map(Number);
    if (end !== start + 1) {
      throw new BadRequestException('Academic year must contain consecutive years');
    }
  }

  private findDuplicateCodes(codes: string[]) {
    const seen = new Set<string>();
    return [...new Set(codes.filter((code) => seen.has(code) || !seen.add(code)))];
  }
}
