-- CreateTable
CREATE TABLE `optimization_placement_issues` (
    `id` VARCHAR(36) NOT NULL,
    `optimizationId` VARCHAR(36) NOT NULL,
    `type` ENUM('UNSCHEDULED', 'FORCED_PLACEMENT', 'ROOM_FALLBACK', 'SAVE_REJECTED') NOT NULL,
    `severity` ENUM('BLOCKER', 'WARNING') NOT NULL,
    `courseCode` VARCHAR(50) NOT NULL,
    `courseName` VARCHAR(255) NOT NULL,
    `className` VARCHAR(255) NULL,
    `prodi` VARCHAR(255) NULL,
    `classType` VARCHAR(20) NULL,
    `lecturerCodes` JSON NOT NULL,
    `roomCode` VARCHAR(50) NULL,
    `day` VARCHAR(20) NULL,
    `startTime` VARCHAR(10) NULL,
    `endTime` VARCHAR(10) NULL,
    `reason` TEXT NOT NULL,
    `details` JSON NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `optimization_placement_issues_optimizationId_idx`(`optimizationId`),
    INDEX `optimization_placement_issues_type_idx`(`type`),
    INDEX `optimization_placement_issues_severity_idx`(`severity`),
    INDEX `optimization_placement_issues_optimizationId_severity_idx`(`optimizationId`, `severity`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `optimization_placement_issues` ADD CONSTRAINT `optimization_placement_issues_optimizationId_fkey` FOREIGN KEY (`optimizationId`) REFERENCES `optimization_results`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
