ALTER TABLE `app_settings`
  ADD COLUMN `defaultOptimizationPreset` VARCHAR(10) NOT NULL DEFAULT 'FAST' AFTER `activeVersionId`,
  ADD COLUMN `askOptimizationPresetBeforeStart` BOOLEAN NOT NULL DEFAULT true AFTER `defaultOptimizationPreset`;

UPDATE `app_settings`
SET
  `defaultOptimizationPreset` = 'FAST',
  `askOptimizationPresetBeforeStart` = true
WHERE `id` = 'general';
