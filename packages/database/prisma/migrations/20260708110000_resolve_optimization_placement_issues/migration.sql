ALTER TABLE `optimization_placement_issues`
  ADD COLUMN `resolvedAt` DATETIME(0) NULL,
  ADD COLUMN `resolvedBy` VARCHAR(36) NULL,
  ADD COLUMN `resolvedScheduleEntryId` VARCHAR(36) NULL;

CREATE INDEX `optimization_placement_issues_optimizationId_resolvedAt_idx`
  ON `optimization_placement_issues`(`optimizationId`, `resolvedAt`);
