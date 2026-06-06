DROP TABLE IF EXISTS `lecturer_research_days`;
DROP TABLE IF EXISTS `lecturer_preferred_times`;

ALTER TABLE `lecturers`
  DROP COLUMN `transitTime`,
  DROP COLUMN `maxDailyPeriods`,
  DROP COLUMN `preferredRoom`;

CREATE TABLE `lecturer_unavailabilities` (
  `id` VARCHAR(36) NOT NULL,
  `lecturerId` VARCHAR(36) NOT NULL,
  `day` ENUM('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY') NOT NULL,
  `startSlot` INTEGER NOT NULL,
  `endSlot` INTEGER NOT NULL,
  `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

  UNIQUE INDEX `lecturer_unavailabilities_lecturerId_day_startSlot_endSlot_key`(`lecturerId`, `day`, `startSlot`, `endSlot`),
  INDEX `lecturer_unavailabilities_lecturerId_idx`(`lecturerId`),
  INDEX `lecturer_unavailabilities_day_idx`(`day`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `lecturer_unavailabilities`
  ADD CONSTRAINT `lecturer_unavailabilities_lecturerId_fkey`
  FOREIGN KEY (`lecturerId`) REFERENCES `lecturers`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;
