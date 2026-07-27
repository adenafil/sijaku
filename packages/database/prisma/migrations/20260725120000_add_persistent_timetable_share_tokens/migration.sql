ALTER TABLE `timetable_shares`
    ADD COLUMN `encryptedToken` TEXT NULL,
    ADD COLUMN `snapshotUpdatedAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0);

UPDATE `timetable_shares`
SET `snapshotUpdatedAt` = `createdAt`;

DROP INDEX `timetable_shares_tokenPrefix_idx` ON `timetable_shares`;

ALTER TABLE `timetable_shares`
    DROP COLUMN `tokenPrefix`;
