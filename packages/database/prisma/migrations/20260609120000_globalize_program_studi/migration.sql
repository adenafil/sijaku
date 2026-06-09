CREATE TEMPORARY TABLE `_program_studi_canonical` AS
SELECT `id`, `code`
FROM (
    SELECT
        `id`,
        `code`,
        ROW_NUMBER() OVER (
            PARTITION BY `code`
            ORDER BY `createdAt` ASC, `id` ASC
        ) AS `row_num`
    FROM `program_studi`
) AS `ranked_program_studi`
WHERE `row_num` = 1;

UPDATE `lecturers` AS `l`
INNER JOIN `program_studi` AS `ps` ON `ps`.`id` = `l`.`prodiId`
INNER JOIN `_program_studi_canonical` AS `canonical` ON `canonical`.`code` = `ps`.`code`
SET `l`.`prodiId` = `canonical`.`id`
WHERE `l`.`prodiId` <> `canonical`.`id`;

UPDATE `course_classes` AS `cc`
INNER JOIN `program_studi` AS `ps` ON `ps`.`id` = `cc`.`prodiId`
INNER JOIN `_program_studi_canonical` AS `canonical` ON `canonical`.`code` = `ps`.`code`
SET `cc`.`prodiId` = `canonical`.`id`
WHERE `cc`.`prodiId` <> `canonical`.`id`;

DELETE `ps`
FROM `program_studi` AS `ps`
LEFT JOIN `_program_studi_canonical` AS `canonical` ON `canonical`.`id` = `ps`.`id`
WHERE `canonical`.`id` IS NULL;

DROP TEMPORARY TABLE `_program_studi_canonical`;

ALTER TABLE `program_studi`
    DROP FOREIGN KEY `program_studi_versionId_fkey`;

ALTER TABLE `program_studi`
    DROP INDEX `program_studi_versionId_code_key`,
    DROP INDEX `program_studi_versionId_idx`,
    ADD UNIQUE INDEX `program_studi_code_key`(`code`);

ALTER TABLE `program_studi`
    DROP COLUMN `versionId`;
