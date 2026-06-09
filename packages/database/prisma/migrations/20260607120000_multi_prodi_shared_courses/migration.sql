ALTER TABLE `courses`
    ADD COLUMN `audienceSignature` VARCHAR(255) NULL,
    MODIFY `kelas` VARCHAR(255) NOT NULL;

ALTER TABLE `course_classes`
    ADD COLUMN `prodiId` VARCHAR(36) NULL,
    ADD COLUMN `sortOrder` INT NULL;

UPDATE `course_classes` cc
INNER JOIN `courses` c ON c.`id` = cc.`courseId`
SET
    cc.`prodiId` = c.`prodiId`,
    cc.`sortOrder` = COALESCE(NULLIF(FIND_IN_SET(REPLACE(cc.`className`, ' ', ''), REPLACE(c.`kelas`, ' ', '')), 0), 1)
WHERE cc.`prodiId` IS NULL OR cc.`sortOrder` IS NULL;

UPDATE `courses`
SET `audienceSignature` = LOWER(REPLACE(`kelas`, ' ', ''))
WHERE `audienceSignature` IS NULL;

ALTER TABLE `course_classes`
    MODIFY `prodiId` VARCHAR(36) NOT NULL,
    MODIFY `sortOrder` INT NOT NULL,
    ADD INDEX `course_classes_courseId_sortOrder_idx`(`courseId`, `sortOrder`),
    ADD INDEX `course_classes_prodiId_idx`(`prodiId`);

ALTER TABLE `course_classes`
    ADD CONSTRAINT `course_classes_prodiId_fkey`
        FOREIGN KEY (`prodiId`) REFERENCES `program_studi`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `courses`
    MODIFY `audienceSignature` VARCHAR(255) NOT NULL,
    DROP FOREIGN KEY `courses_prodiId_fkey`,
    DROP INDEX `courses_versionId_code_kelas_prodiId_key`,
    DROP INDEX `courses_prodiId_idx`,
    DROP COLUMN `prodiId`,
    ADD UNIQUE INDEX `courses_versionId_code_audienceSignature_key`(`versionId`, `code`, `audienceSignature`),
    ADD INDEX `courses_audienceSignature_idx`(`audienceSignature`);
