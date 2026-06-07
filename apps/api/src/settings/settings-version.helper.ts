import { prisma, SemesterType } from '@sijaku/database';

const GENERAL_SETTINGS_ID = 'general';
const DEFAULT_ACADEMIC_YEAR = '2025/2026';
const DEFAULT_SEMESTER_TYPE = SemesterType.GENAP;

export async function getOrCreateActiveAcademicVersionId(): Promise<string> {
  if (!prisma.appSetting || !prisma.academicVersion) {
    return 'version-default';
  }

  const settings = await prisma.appSetting.findUnique({
    where: { id: GENERAL_SETTINGS_ID },
  });

  if (settings?.activeVersionId) {
    return settings.activeVersionId;
  }

  let activeVersion = await prisma.academicVersion.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: 'asc' },
  });

  if (!activeVersion) {
    activeVersion = await prisma.academicVersion.create({
      data: {
        academicYear: DEFAULT_ACADEMIC_YEAR,
        semesterType: DEFAULT_SEMESTER_TYPE,
        isActive: true,
      },
    });
  }

  await prisma.appSetting.upsert({
    where: { id: GENERAL_SETTINGS_ID },
    update: { activeVersionId: activeVersion.id },
    create: {
      id: GENERAL_SETTINGS_ID,
      activeVersionId: activeVersion.id,
      defaultOptimizationPreset: 'FAST',
      askOptimizationPresetBeforeStart: true,
    },
  });

  return activeVersion.id;
}
