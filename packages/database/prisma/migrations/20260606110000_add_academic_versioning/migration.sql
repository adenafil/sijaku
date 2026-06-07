CREATE TABLE `academic_versions` (
    `id` VARCHAR(36) NOT NULL,
    `academicYear` VARCHAR(9) NOT NULL,
    `semesterType` ENUM('GANJIL', 'GENAP') NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` DATETIME(0) NOT NULL,

    UNIQUE INDEX `academic_versions_academicYear_semesterType_key`(`academicYear`, `semesterType`),
    INDEX `academic_versions_isActive_idx`(`isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `app_settings`
    ADD COLUMN `activeVersionId` VARCHAR(36) NULL;

ALTER TABLE `program_studi`
    ADD COLUMN `versionId` VARCHAR(36) NULL;

ALTER TABLE `courses`
    ADD COLUMN `versionId` VARCHAR(36) NULL;

ALTER TABLE `lecturers`
    ADD COLUMN `versionId` VARCHAR(36) NULL;

ALTER TABLE `rooms`
    ADD COLUMN `versionId` VARCHAR(36) NULL;

ALTER TABLE `schedule_entries`
    ADD COLUMN `versionId` VARCHAR(36) NULL;

ALTER TABLE `optimization_results`
    ADD COLUMN `versionId` VARCHAR(36) NULL;

SET @source_academic_year = COALESCE(
    (SELECT `academicYear` FROM `app_settings` WHERE `id` = 'general' LIMIT 1),
    '2025/2026'
);
SET @source_semester_type = COALESCE(
    (SELECT `semesterType` FROM `app_settings` WHERE `id` = 'general' LIMIT 1),
    'GENAP'
);
SET @active_version_id = UUID();

INSERT INTO `academic_versions` (
    `id`,
    `academicYear`,
    `semesterType`,
    `isActive`,
    `createdAt`,
    `updatedAt`
) VALUES (
    @active_version_id,
    @source_academic_year,
    @source_semester_type,
    true,
    NOW(),
    NOW()
);

UPDATE `app_settings`
SET
    `academicYear` = @source_academic_year,
    `semesterType` = @source_semester_type,
    `activeVersionId` = @active_version_id,
    `updatedAt` = NOW()
WHERE `id` = 'general';

INSERT INTO `app_settings` (`id`, `academicYear`, `semesterType`, `activeVersionId`, `createdAt`, `updatedAt`)
SELECT 'general', @source_academic_year, @source_semester_type, @active_version_id, NOW(), NOW()
WHERE NOT EXISTS (
    SELECT 1 FROM `app_settings` WHERE `id` = 'general'
);

UPDATE `program_studi` SET `versionId` = @active_version_id WHERE `versionId` IS NULL;
UPDATE `courses` SET `versionId` = @active_version_id WHERE `versionId` IS NULL;
UPDATE `lecturers` SET `versionId` = @active_version_id WHERE `versionId` IS NULL;
UPDATE `rooms` SET `versionId` = @active_version_id WHERE `versionId` IS NULL;
UPDATE `schedule_entries` SET `versionId` = @active_version_id WHERE `versionId` IS NULL;
UPDATE `optimization_results` SET `versionId` = @active_version_id WHERE `versionId` IS NULL;

ALTER TABLE `app_settings`
    MODIFY `activeVersionId` VARCHAR(36) NOT NULL,
    DROP COLUMN `academicYear`,
    DROP COLUMN `semesterType`;

ALTER TABLE `program_studi`
    MODIFY `versionId` VARCHAR(36) NOT NULL,
    DROP INDEX `program_studi_code_key`,
    ADD UNIQUE INDEX `program_studi_versionId_code_key`(`versionId`, `code`),
    ADD INDEX `program_studi_versionId_idx`(`versionId`);

ALTER TABLE `courses`
    MODIFY `versionId` VARCHAR(36) NOT NULL,
    DROP INDEX `courses_code_kelas_prodiId_key`,
    ADD UNIQUE INDEX `courses_versionId_code_kelas_prodiId_key`(`versionId`, `code`, `kelas`, `prodiId`),
    ADD INDEX `courses_versionId_idx`(`versionId`);

ALTER TABLE `lecturers`
    MODIFY `versionId` VARCHAR(36) NOT NULL,
    DROP INDEX `lecturers_code_key`,
    ADD UNIQUE INDEX `lecturers_versionId_code_key`(`versionId`, `code`),
    ADD INDEX `lecturers_versionId_idx`(`versionId`);

ALTER TABLE `rooms`
    MODIFY `versionId` VARCHAR(36) NOT NULL,
    DROP INDEX `rooms_code_key`,
    ADD UNIQUE INDEX `rooms_versionId_code_key`(`versionId`, `code`),
    ADD INDEX `rooms_versionId_idx`(`versionId`);

ALTER TABLE `schedule_entries`
    MODIFY `versionId` VARCHAR(36) NOT NULL,
    ADD INDEX `schedule_entries_versionId_idx`(`versionId`);

ALTER TABLE `optimization_results`
    MODIFY `versionId` VARCHAR(36) NOT NULL,
    ADD INDEX `optimization_results_versionId_idx`(`versionId`);

ALTER TABLE `app_settings`
    ADD CONSTRAINT `app_settings_activeVersionId_fkey`
        FOREIGN KEY (`activeVersionId`) REFERENCES `academic_versions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `program_studi`
    ADD CONSTRAINT `program_studi_versionId_fkey`
        FOREIGN KEY (`versionId`) REFERENCES `academic_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `courses`
    ADD CONSTRAINT `courses_versionId_fkey`
        FOREIGN KEY (`versionId`) REFERENCES `academic_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `lecturers`
    ADD CONSTRAINT `lecturers_versionId_fkey`
        FOREIGN KEY (`versionId`) REFERENCES `academic_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `rooms`
    ADD CONSTRAINT `rooms_versionId_fkey`
        FOREIGN KEY (`versionId`) REFERENCES `academic_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `schedule_entries`
    ADD CONSTRAINT `schedule_entries_versionId_fkey`
        FOREIGN KEY (`versionId`) REFERENCES `academic_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `optimization_results`
    ADD CONSTRAINT `optimization_results_versionId_fkey`
        FOREIGN KEY (`versionId`) REFERENCES `academic_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
