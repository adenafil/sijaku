-- AlterTable
ALTER TABLE `activity_logs`
    MODIFY `type` ENUM(
      'OPTIMIZATION_STARTED',
      'OPTIMIZATION_COMPLETED',
      'OPTIMIZATION_FAILED',
      'OPTIMIZATION_CANCELLED',
      'OPTIMIZATION_RETRIED',
      'OPTIMIZATION_APPLIED',
      'OPTIMIZATION_DELETED',
      'CONFLICT_DETECTED',
      'COURSE_CREATED',
      'COURSE_UPDATED',
      'COURSE_DELETED',
      'LECTURER_CREATED',
      'LECTURER_UPDATED',
      'LECTURER_DELETED',
      'ROOM_CREATED',
      'ROOM_UPDATED',
      'ROOM_DELETED',
      'SETTINGS_UPDATED',
      'SCHEDULE_CREATED',
      'SCHEDULE_UPDATED',
      'SCHEDULE_DELETED',
      'SCHEDULE_BULK_UPDATED',
      'SCHEDULES_CLEARED',
      'IMPORT_COMPLETED',
      'EXPORT_COMPLETED',
      'SYSTEM_ERROR'
    ) NOT NULL;

-- CreateTable
CREATE TABLE `notification_cursors` (
    `userId` VARCHAR(36) NOT NULL,
    `lastReadAt` DATETIME(0) NULL,
    `updatedAt` DATETIME(0) NOT NULL,

    PRIMARY KEY (`userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `notification_cursors`
    ADD CONSTRAINT `notification_cursors_userId_fkey`
    FOREIGN KEY (`userId`) REFERENCES `users`(`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE;

-- Backfill existing users so historical logs do not appear unread on deploy.
INSERT INTO `notification_cursors` (`userId`, `lastReadAt`, `updatedAt`)
SELECT `id`, CURRENT_TIMESTAMP(0), CURRENT_TIMESTAMP(0)
FROM `users`
ON DUPLICATE KEY UPDATE
  `lastReadAt` = COALESCE(`notification_cursors`.`lastReadAt`, VALUES(`lastReadAt`)),
  `updatedAt` = VALUES(`updatedAt`);
