-- CreateTable
CREATE TABLE `app_settings` (
    `id` VARCHAR(50) NOT NULL,
    `academicYear` VARCHAR(9) NOT NULL,
    `semesterType` ENUM('GANJIL', 'GENAP') NOT NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` DATETIME(0) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `app_settings` (`id`, `academicYear`, `semesterType`, `createdAt`, `updatedAt`)
VALUES ('general', '2025/2026', 'GENAP', CURRENT_TIMESTAMP(0), CURRENT_TIMESTAMP(0))
ON DUPLICATE KEY UPDATE
  `academicYear` = VALUES(`academicYear`),
  `semesterType` = VALUES(`semesterType`),
  `updatedAt` = VALUES(`updatedAt`);
