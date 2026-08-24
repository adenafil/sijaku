import { z } from 'zod';

import {
  AlgorithmType,
  OptimizationStatus,
} from './optimization/optimization.types';
import { CourseJenis, ClassType } from './courses/courses.types';
import { DayOfWeek } from './schedules/schedules.types';
import { RoomLocation, RoomType } from './rooms/rooms.types';

import type {
  AssignLecturerDto,
  AssignRoomDto,
  CourseFilters,
  CreateCourseDto,
  ReplaceCourseLecturersDto,
  UpdateCourseDto,
} from './courses/courses.types';
import type {
  AddLecturerUnavailabilityDto,
  CreateLecturerDto,
  LecturerFilters,
  UpdateLecturerDto,
} from './lecturers/lecturers.types';
import type {
  OptimizationFilters,
  OptimizationParams,
  RunOptimizationDto,
} from './optimization/optimization.types';
import type {
  CreateProgramStudiDto,
  UpdateProgramStudiDto,
} from './program-studi/program-studi.types';
import { programStudiDtoSchema } from './program-studi/program-studi.schemas';
import type {
  CreateRoomDto,
  RoomAvailabilityQuery,
  RoomFilters,
  UpdateRoomDto,
} from './rooms/rooms.types';
import type {
  CreateScheduleDto,
  ScheduleFilters,
  UpdateScheduleDto,
  ValidateWithWorkerDto,
} from './schedules/schedules.types';
import type {
  CreateAcademicVersionDto,
  UpdateAcademicVersionDto,
  UpdateOptimizationPreferencesDto,
  UpdateSecuritySettingsDto,
} from './settings/settings.types';
import type {
  ChangePasswordDto,
  RequestPasswordResetDto,
  ResetPasswordDto,
  SignInDto,
  SignUpDto,
  UpdateUserDto,
} from '../auth/auth.types';
import type {
  CreateManagedUserDto,
  ManagedUserFilters,
  ResetManagedUserPasswordDto,
  UpdateManagedUserRoleDto,
  UpdateManagedUserStatusDto,
} from './users/users.types';
import type {
  ClaimInitialAdminDto,
  CompleteInitialSetupDto,
} from './initial-setup/initial-setup.types';

export function validateWith<T>(schema: z.ZodType<T>) {
  return (data: T) => schema.parse(data);
}

const stringIdSchema = z.string().min(1);
const optionalPaginationSchema = {
  page: z.number().int().min(1).optional(),
  limit: z.number().int().min(1).max(100).optional(),
};

export const idInputSchema = z.strictObject({
  id: stringIdSchema,
}) satisfies z.ZodType<{ id: string }>;

export const bulkDeleteInputSchema = z.strictObject({
  ids: z.array(stringIdSchema).min(1),
}) satisfies z.ZodType<{ ids: string[] }>;

const courseJenisSchema = z.enum([CourseJenis.WAJIB, CourseJenis.PILIHAN]);
const classTypeSchema = z.enum([ClassType.PAGI, ClassType.SORE]);
const dayOfWeekSchema = z.enum([
  DayOfWeek.MONDAY,
  DayOfWeek.TUESDAY,
  DayOfWeek.WEDNESDAY,
  DayOfWeek.THURSDAY,
  DayOfWeek.FRIDAY,
  DayOfWeek.SATURDAY,
  DayOfWeek.SUNDAY,
]);
const roomLocationSchema = z.enum([RoomLocation.A, RoomLocation.B]);
const roomTypeSchema = z.enum([RoomType.THEORY, RoomType.LAB_MULTIMEDIA]);
const algorithmTypeSchema = z.enum([
  AlgorithmType.SA,
  AlgorithmType.TS,
  AlgorithmType.HYBRID,
]);
const optimizationStatusSchema = z.enum([
  OptimizationStatus.PENDING,
  OptimizationStatus.RUNNING,
  OptimizationStatus.COMPLETED,
  OptimizationStatus.FAILED,
  OptimizationStatus.CANCELLED,
]);
const optimizationPresetSchema = z.enum(['FAST', 'MEDIUM', 'SLOW']);

export const claimInitialAdminSchema = z.strictObject({
  name: z.string().trim().min(2).max(255),
  email: z.string().trim().toLowerCase().pipe(z.email().max(255)),
  password: z.string().min(12).max(128),
}) satisfies z.ZodType<ClaimInitialAdminDto>;

export const completeInitialSetupSchema = z.strictObject({
  academicYear: z
    .string()
    .regex(/^\d{4}\/\d{4}$/)
    .refine((value) => Number(value.slice(5)) === Number(value.slice(0, 4)) + 1),
  semesterType: z.enum(['GANJIL', 'GENAP']),
  programStudis: z
    .array(
      z.strictObject({
        code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]+$/).max(10),
        name: z.string().trim().min(2).max(255),
      }),
    )
    .min(1)
    .refine(
      (items) => new Set(items.map((item) => item.code)).size === items.length,
      { message: 'Kode Program Studi harus unik' },
    ),
}) satisfies z.ZodType<CompleteInitialSetupDto>;

const courseClassAudienceSchema = z.strictObject({
  prodiId: stringIdSchema,
  className: z.string().min(1),
});

export const courseFiltersSchema = z
  .strictObject({
    ...optionalPaginationSchema,
    search: z.string().optional(),
    prodiId: z.string().optional(),
    code: z.string().optional(),
    jenis: courseJenisSchema.optional(),
    classType: classTypeSchema.optional(),
    shouldOnTheLab: z.boolean().optional(),
  })
  .optional() satisfies z.ZodType<CourseFilters | undefined>;

const createCourseDtoSchema = z.strictObject({
  classes: z.array(courseClassAudienceSchema).min(1),
  code: z.string().min(1),
  name: z.string().min(1),
  sks: z.number().int().min(1).max(6),
  jenis: courseJenisSchema.optional(),
  peserta: z.number().int().min(1),
  classType: classTypeSchema.optional(),
  shouldOnTheLab: z.boolean().optional(),
}) satisfies z.ZodType<CreateCourseDto>;

const updateCourseDtoSchema =
  createCourseDtoSchema.partial() satisfies z.ZodType<UpdateCourseDto>;

export const createCourseInputSchema = z.strictObject({
  data: createCourseDtoSchema,
}) satisfies z.ZodType<{ data: CreateCourseDto }>;

export const updateCourseInputSchema = z.strictObject({
  id: stringIdSchema,
  data: updateCourseDtoSchema,
}) satisfies z.ZodType<{ id: string; data: UpdateCourseDto }>;

export const getCourseByCodeInputSchema = z.strictObject({
  code: z.string().min(1),
  kelas: z.string().optional(),
}) satisfies z.ZodType<{ code: string; kelas?: string }>;

const assignLecturerDtoSchema = z.strictObject({
  lecturerId: stringIdSchema,
  lecturerType: z.string().min(1),
}) satisfies z.ZodType<AssignLecturerDto>;

const replaceCourseLecturersDtoSchema = z.strictObject({
  lecturerIds: z.array(stringIdSchema).min(1),
}) satisfies z.ZodType<ReplaceCourseLecturersDto>;

const assignRoomDtoSchema = z.strictObject({
  roomId: stringIdSchema,
}) satisfies z.ZodType<AssignRoomDto>;

export const assignLecturerInputSchema = z.strictObject({
  courseId: stringIdSchema,
  data: assignLecturerDtoSchema,
}) satisfies z.ZodType<{ courseId: string; data: AssignLecturerDto }>;

export const replaceCourseLecturersInputSchema = z.strictObject({
  courseId: stringIdSchema,
  data: replaceCourseLecturersDtoSchema,
}) satisfies z.ZodType<{ courseId: string; data: ReplaceCourseLecturersDto }>;

export const removeLecturerInputSchema = z.strictObject({
  courseId: stringIdSchema,
  lecturerId: stringIdSchema,
}) satisfies z.ZodType<{ courseId: string; lecturerId: string }>;

export const assignRoomInputSchema = z.strictObject({
  courseId: stringIdSchema,
  data: assignRoomDtoSchema,
}) satisfies z.ZodType<{ courseId: string; data: AssignRoomDto }>;

export const removeRoomInputSchema = z.strictObject({
  courseId: stringIdSchema,
  roomId: stringIdSchema,
}) satisfies z.ZodType<{ courseId: string; roomId: string }>;

export const lecturerFiltersSchema = z
  .strictObject({
    ...optionalPaginationSchema,
    search: z.string().optional(),
    prodiId: z.string().optional(),
  })
  .optional() satisfies z.ZodType<LecturerFilters | undefined>;

const createLecturerDtoSchema = z.strictObject({
  code: z.string().min(1),
  name: z.string().min(1),
  prodiId: stringIdSchema,
}) satisfies z.ZodType<CreateLecturerDto>;

const updateLecturerDtoSchema =
  createLecturerDtoSchema.partial() satisfies z.ZodType<UpdateLecturerDto>;

export const createLecturerInputSchema = z.strictObject({
  data: createLecturerDtoSchema,
}) satisfies z.ZodType<{ data: CreateLecturerDto }>;

export const updateLecturerInputSchema = z.strictObject({
  id: stringIdSchema,
  data: updateLecturerDtoSchema,
}) satisfies z.ZodType<{ id: string; data: UpdateLecturerDto }>;

const lecturerUnavailabilityDtoSchema = z.strictObject({
  day: z.string().min(1),
  startSlot: z.number().int().min(1),
  endSlot: z.number().int().min(1),
}) satisfies z.ZodType<AddLecturerUnavailabilityDto>;

export const lecturerUnavailabilityInputSchema = z.strictObject({
  lecturerId: stringIdSchema,
  data: lecturerUnavailabilityDtoSchema,
}) satisfies z.ZodType<{
  lecturerId: string;
  data: AddLecturerUnavailabilityDto;
}>;

export const removeLecturerUnavailabilityInputSchema = z.strictObject({
  lecturerId: stringIdSchema,
  unavailabilityId: stringIdSchema,
}) satisfies z.ZodType<{ lecturerId: string; unavailabilityId: string }>;

export const roomFiltersSchema = z
  .strictObject({
    ...optionalPaginationSchema,
    search: z.string().optional(),
    type: roomTypeSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .optional() satisfies z.ZodType<RoomFilters | undefined>;

const createRoomDtoSchema = z.strictObject({
  code: z.string().min(1),
  name: z.string().min(1),
  location: roomLocationSchema,
  type: roomTypeSchema.optional(),
  capacity: z.number().int().min(1),
  isActive: z.boolean().optional(),
}) satisfies z.ZodType<CreateRoomDto>;

const updateRoomDtoSchema =
  createRoomDtoSchema.partial() satisfies z.ZodType<UpdateRoomDto>;

export const createRoomInputSchema = z.strictObject({
  data: createRoomDtoSchema,
}) satisfies z.ZodType<{ data: CreateRoomDto }>;

export const updateRoomInputSchema = z.strictObject({
  id: stringIdSchema,
  data: updateRoomDtoSchema,
}) satisfies z.ZodType<{ id: string; data: UpdateRoomDto }>;

const roomAvailabilityQuerySchema = z.strictObject({
  day: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  courseId: z.string().optional(),
  minCapacity: z.number().int().min(1).optional(),
}) satisfies z.ZodType<RoomAvailabilityQuery>;

export const roomAvailabilityInputSchema = z
  .strictObject({
    query: roomAvailabilityQuerySchema.optional(),
  })
  .optional() satisfies z.ZodType<
  { query?: RoomAvailabilityQuery } | undefined
>;

export const scheduleFiltersInputSchema = z
  .strictObject({
    filters: z
      .strictObject({
        courseId: z.string().optional(),
        lecturerId: z.string().optional(),
        roomId: z.string().optional(),
        day: dayOfWeekSchema.optional(),
        isOptimized: z.boolean().optional(),
        optimizationId: z.string().optional(),
      })
      .optional(),
  })
  .optional() satisfies z.ZodType<{ filters?: ScheduleFilters } | undefined>;

const createScheduleDtoSchema = z.strictObject({
  courseId: stringIdSchema,
  lecturerId: stringIdSchema,
  roomId: stringIdSchema,
  day: dayOfWeekSchema,
  startSlot: z.number().int().min(1).max(11),
  duration: z.number().int().min(1).max(4),
  isOptimized: z.boolean().optional(),
  isManualEdit: z.boolean().optional(),
  optimizationId: z.string().optional(),
}) satisfies z.ZodType<CreateScheduleDto>;

const updateScheduleDtoSchema = createScheduleDtoSchema
  .omit({ optimizationId: true })
  .partial() satisfies z.ZodType<UpdateScheduleDto>;

export const createScheduleInputSchema = z.strictObject({
  data: createScheduleDtoSchema,
}) satisfies z.ZodType<{ data: CreateScheduleDto }>;

export const updateScheduleInputSchema = z.strictObject({
  id: stringIdSchema,
  data: updateScheduleDtoSchema,
}) satisfies z.ZodType<{ id: string; data: UpdateScheduleDto }>;

export const bulkCreateSchedulesInputSchema = z.strictObject({
  data: z.array(createScheduleDtoSchema).min(1),
}) satisfies z.ZodType<{ data: CreateScheduleDto[] }>;

const validateScheduleChangeDataSchema = z.strictObject({
  courseId: z.string().optional(),
  lecturerId: z.string().optional(),
  roomId: z.string().optional(),
  day: dayOfWeekSchema.optional(),
  startSlot: z.number().int().min(1).max(17).optional(),
  duration: z.number().int().min(1).max(4).optional(),
});

const validateScheduleChangeSchema = z.strictObject({
  action: z.enum(['create', 'update', 'delete']),
  scheduleId: z.string().optional(),
  data: validateScheduleChangeDataSchema.optional(),
});

const validateWithWorkerDtoSchema = z.strictObject({
  optimizationId: stringIdSchema,
  changes: z.array(validateScheduleChangeSchema),
}) satisfies z.ZodType<ValidateWithWorkerDto>;

export const validateWithWorkerInputSchema = z.strictObject({
  data: validateWithWorkerDtoSchema,
}) satisfies z.ZodType<{ data: ValidateWithWorkerDto }>;

const optimizationParamsSchema = z.strictObject({
  initialTemperature: z.number().min(1000).optional(),
  minTemperature: z.number().optional(),
  coolingRate: z.number().min(0.9).max(0.9999).optional(),
  maxIterations: z.number().int().min(1000).max(1000000).optional(),
  hardConstraintWeight: z.number().min(1000).optional(),
  reheatingThreshold: z.number().int().min(100).optional(),
  reheatingFactor: z.number().min(1).optional(),
  maxReheats: z.number().int().min(1).max(100).optional(),
  tabuSearchEnabled: z.boolean().optional(),
  tabuTenure: z.number().int().min(10).optional(),
  maxTabuListSize: z.number().int().min(100).optional(),
  aspirationEnabled: z.boolean().optional(),
  enableIntensification: z.boolean().optional(),
  intensificationIterations: z.number().int().min(500).optional(),
  maxIntensificationAttempts: z.number().int().min(1).optional(),
  intensificationStagnationLimit: z.number().int().min(1).optional(),
  intensificationStartTemperatureMode: z
    .enum(['phase1-end', 'initial-reset'])
    .optional(),
  intensificationStartTempMultiplier: z.number().min(0.000001).optional(),
  intensificationStartTempCapRatio: z.number().min(0.000001).optional(),
  intensificationUseTabu: z.boolean().optional(),
  intensificationTargetedOperatorNames: z.array(z.string()).optional(),
  intensificationTargetedSelectionRate: z.number().min(0).max(1).optional(),
  intensificationEarlyStopNoBestImproveIterations: z
    .number()
    .int()
    .min(1)
    .optional(),
  intensificationBudgetFractionOfMaxIterations: z
    .number()
    .min(0.000001)
    .max(1)
    .optional(),
  operatorSelectionMode: z.enum(['hybrid', 'roulette-wheel']).optional(),
  logInterval: z.number().int().min(1).optional(),
}) satisfies z.ZodType<OptimizationParams>;

const runOptimizationDtoSchema = z.strictObject({
  name: z.string().min(1),
  algorithmType: algorithmTypeSchema,
  preset: optimizationPresetSchema.optional(),
  parameters: optimizationParamsSchema.optional(),
}) satisfies z.ZodType<RunOptimizationDto>;

export const optimizationFiltersInputSchema = z
  .strictObject({
    filters: z
      .strictObject({
        page: z.number().int().min(1).optional(),
        pageSize: z.number().int().min(1).max(100).optional(),
        algorithmType: algorithmTypeSchema.optional(),
        status: optimizationStatusSchema.optional(),
      })
      .optional(),
  })
  .optional() satisfies z.ZodType<
  { filters?: OptimizationFilters } | undefined
>;

export const runOptimizationInputSchema = z
  .strictObject({
    data: runOptimizationDtoSchema.optional(),
  })
  .optional() satisfies z.ZodType<{ data?: RunOptimizationDto } | undefined>;

export const exportOptimizationInputSchema = z.strictObject({
  id: stringIdSchema,
  format: z.enum(['csv', 'json']),
}) satisfies z.ZodType<{ id: string; format: 'csv' | 'json' }>;

export const exportOptimizationTimetablePdfInputSchema = z.strictObject({
  id: stringIdSchema,
  variant: z.enum(['color', 'plain']).optional(),
  basis: z.enum(['class', 'lecturer', 'summary']).optional(),
}) satisfies z.ZodType<{
  id: string;
  variant?: 'color' | 'plain';
  basis?: 'class' | 'lecturer' | 'summary';
}>;

const timetableShareBasisSchema = z.enum(['class', 'lecturer', 'summary']);
const timetableShareVariantSchema = z.enum(['color', 'plain']);

export const createTimetableShareInputSchema = z.strictObject({
  id: stringIdSchema,
  basis: timetableShareBasisSchema,
  variant: timetableShareVariantSchema,
});

export const revokeTimetableShareInputSchema = z.strictObject({
  id: stringIdSchema,
  shareId: stringIdSchema,
});

export const updateTimetableSharePdfInputSchema =
  revokeTimetableShareInputSchema;
export const deleteTimetableShareInputSchema = revokeTimetableShareInputSchema;

export const recentActivityInputSchema = z
  .strictObject({
    page: z.number().int().min(1).optional(),
    limit: z.number().int().min(1).max(100).optional(),
  })
  .optional() satisfies z.ZodType<
  { page?: number; limit?: number } | undefined
>;

export const createProgramStudiInputSchema = z.strictObject({
  data: programStudiDtoSchema,
}) satisfies z.ZodType<{ data: CreateProgramStudiDto }>;

export const updateProgramStudiInputSchema = z.strictObject({
  id: stringIdSchema,
  data: programStudiDtoSchema.partial(),
}) satisfies z.ZodType<{ id: string; data: UpdateProgramStudiDto }>;

export const downloadTemplateInputSchema = z.strictObject({
  type: z.enum(['courses', 'lecturers', 'rooms']),
}) satisfies z.ZodType<{ type: 'courses' | 'lecturers' | 'rooms' }>;

const optimizationPreferencesSchema = z.strictObject({
  defaultOptimizationPreset: optimizationPresetSchema,
  askOptimizationPresetBeforeStart: z.boolean(),
  optimizationAdvancedOverrides: optimizationParamsSchema.partial().optional(),
}) satisfies z.ZodType<UpdateOptimizationPreferencesDto>;

export const updateOptimizationPreferencesSchema =
  optimizationPreferencesSchema;

const academicVersionDtoSchema = z.strictObject({
  academicYear: z.string().min(1),
  semesterType: z.enum(['GANJIL', 'GENAP']),
});

export const createAcademicVersionSchema =
  academicVersionDtoSchema satisfies z.ZodType<CreateAcademicVersionDto>;
export const updateAcademicVersionInputSchema = z.strictObject({
  id: stringIdSchema,
  payload:
    academicVersionDtoSchema satisfies z.ZodType<UpdateAcademicVersionDto>,
}) satisfies z.ZodType<{ id: string; payload: UpdateAcademicVersionDto }>;

const emailSchema = z.string().email();

export const signUpSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(12).max(128),
  name: z.string().trim().min(2).max(255),
}) satisfies z.ZodType<SignUpDto>;

export const signInSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1),
  rememberMe: z.boolean().optional(),
}) satisfies z.ZodType<SignInDto>;

export const updateUserSchema = z.strictObject({
  name: z.string().optional(),
  image: z.string().optional(),
}) satisfies z.ZodType<UpdateUserDto>;

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(12).max(128),
}) satisfies z.ZodType<ChangePasswordDto>;

export const requestPasswordResetSchema = z.strictObject({
  email: emailSchema,
}) satisfies z.ZodType<RequestPasswordResetDto>;

export const resetPasswordSchema = z.strictObject({
  token: z.string().min(1),
  newPassword: z.string().min(12).max(128),
}) satisfies z.ZodType<ResetPasswordDto>;

export const updateSecuritySettingsSchema = z.strictObject({
  publicRegistrationEnabled: z.boolean(),
}) satisfies z.ZodType<UpdateSecuritySettingsDto>;

const managedUserRoleSchema = z.enum(['admin', 'user']);

export const listManagedUsersSchema = z.strictObject({
  page: z.number().int().min(1).optional(),
  pageSize: z.number().int().min(1).max(100).optional(),
  search: z.string().max(255).optional(),
  role: managedUserRoleSchema.optional(),
  status: z.enum(['active', 'inactive']).optional(),
}) satisfies z.ZodType<ManagedUserFilters>;

export const createManagedUserSchema = z.strictObject({
  name: z.string().trim().min(2).max(255),
  email: emailSchema,
  password: z.string().min(12).max(128),
  role: managedUserRoleSchema,
}) satisfies z.ZodType<CreateManagedUserDto>;

export const updateManagedUserRoleSchema = z.strictObject({
  id: stringIdSchema,
  role: managedUserRoleSchema,
}) satisfies z.ZodType<UpdateManagedUserRoleDto>;

export const updateManagedUserStatusSchema = z.strictObject({
  id: stringIdSchema,
  active: z.boolean(),
  reason: z.string().max(500).optional(),
}) satisfies z.ZodType<UpdateManagedUserStatusDto>;

export const resetManagedUserPasswordSchema = z.strictObject({
  id: stringIdSchema,
  newPassword: z.string().min(12).max(128),
}) satisfies z.ZodType<ResetManagedUserPasswordDto>;
