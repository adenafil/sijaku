export type SemesterType = 'GANJIL' | 'GENAP';
export type OptimizationPreset = 'FAST' | 'MEDIUM' | 'SLOW';

import type { OptimizationParams } from '../optimization/optimization.types';

export interface AcademicVersion {
  id: string;
  academicYear: string;
  semesterType: SemesterType;
  isActive: boolean;
  semesterLabel: string;
  pdfTitle: string;
  createdAt: string;
  updatedAt: string;
}

export interface GeneralSettings {
  activeVersionId: string;
  academicYear: string;
  semesterType: SemesterType;
  semesterLabel: string;
  pdfTitle: string;
  defaultOptimizationPreset: OptimizationPreset;
  askOptimizationPresetBeforeStart: boolean;
  optimizationAdvancedOverrides: Partial<OptimizationParams>;
}

export interface CreateAcademicVersionDto {
  academicYear: string;
  semesterType: SemesterType;
}

export interface UpdateAcademicVersionDto {
  academicYear: string;
  semesterType: SemesterType;
}

export interface UpdateOptimizationPreferencesDto {
  defaultOptimizationPreset: OptimizationPreset;
  askOptimizationPresetBeforeStart: boolean;
  optimizationAdvancedOverrides?: Partial<OptimizationParams>;
}

export interface SecuritySettings {
  publicRegistrationEnabled: boolean;
}

export interface PublicRegistrationStatus {
  publicRegistrationEnabled: boolean;
}

export interface UpdateSecuritySettingsDto {
  publicRegistrationEnabled: boolean;
}

export interface IntegrationSettings {
  hasActiveKey: boolean;
  keyPreview: string | null;
  keyPrefix: string | null;
  keyLastFour: string | null;
  keyCreatedAt: string | null;
  keyLastUsedAt: string | null;
}

export interface RegenerateIntegrationApiKeyResponse extends IntegrationSettings {
  apiKey: string;
}
