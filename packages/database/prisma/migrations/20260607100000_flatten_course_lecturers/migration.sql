ALTER TABLE `course_lecturers`
    ADD COLUMN `position` INTEGER NULL;

UPDATE `course_lecturers`
SET `position` = CASE `lecturerType`
    WHEN 'PRIMARY_1' THEN 1
    WHEN 'PRIMARY_2' THEN 2
    WHEN 'EXTERNAL_1' THEN 3
    WHEN 'EXTERNAL_2' THEN 4
    ELSE 1
END;

ALTER TABLE `course_lecturers`
    MODIFY `position` INTEGER NOT NULL,
    DROP INDEX `course_lecturers_courseId_lecturerId_lecturerType_key`,
    ADD UNIQUE INDEX `course_lecturers_courseId_position_key`(`courseId`, `position`),
    ADD UNIQUE INDEX `course_lecturers_courseId_lecturerId_key`(`courseId`, `lecturerId`),
    DROP COLUMN `lecturerType`;
