-- AlterTable
ALTER TABLE `optimization_iterations` ADD COLUMN `acceptanceProb` DECIMAL(5, 4) NULL,
    ADD COLUMN `coolingRate` DECIMAL(10, 6) NULL,
    ADD COLUMN `deltaCost` DECIMAL(10, 4) NULL,
    ADD COLUMN `improvement` DECIMAL(5, 2) NULL,
    ADD COLUMN `isReheating` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `optimization_results` ADD COLUMN `acceptedMoves` INTEGER NULL DEFAULT 0,
    ADD COLUMN `avgIterationTime` DECIMAL(10, 2) NULL,
    ADD COLUMN `canceledAt` DATETIME(0) NULL,
    ADD COLUMN `canceledBy` VARCHAR(36) NULL,
    ADD COLUMN `convergenceIteration` INTEGER NULL,
    ADD COLUMN `finalTemperature` DECIMAL(10, 4) NULL,
    ADD COLUMN `jobId` VARCHAR(36) NULL,
    ADD COLUMN `peakMemoryUsage` DECIMAL(10, 2) NULL,
    ADD COLUMN `rejectedMoves` INTEGER NULL DEFAULT 0,
    ADD COLUMN `totalReheats` INTEGER NULL DEFAULT 0;

-- CreateTable
CREATE TABLE `schedule_backups` (
    `id` VARCHAR(36) NOT NULL,
    `optimizationId` VARCHAR(36) NOT NULL,
    `backupData` JSON NOT NULL,
    `backupType` ENUM('FULL', 'INCREMENTAL') NOT NULL DEFAULT 'FULL',
    `entryCount` INTEGER NOT NULL,
    `originalStatus` VARCHAR(20) NOT NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `restoredAt` DATETIME(0) NULL,
    `restoredBy` VARCHAR(36) NULL,

    INDEX `schedule_backups_optimizationId_idx`(`optimizationId`),
    INDEX `schedule_backups_createdAt_idx`(`createdAt`),
    INDEX `schedule_backups_backupType_idx`(`backupType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `optimization_jobs` (
    `id` VARCHAR(36) NOT NULL,
    `jobName` VARCHAR(255) NOT NULL,
    `status` ENUM('PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED', 'RETRYING') NOT NULL DEFAULT 'PENDING',
    `priority` INTEGER NOT NULL DEFAULT 5,
    `data` JSON NOT NULL,
    `progress` INTEGER NOT NULL DEFAULT 0,
    `progressData` JSON NULL,
    `errorMessage` TEXT NULL,
    `errorStack` TEXT NULL,
    `startedAt` DATETIME(0) NULL,
    `completedAt` DATETIME(0) NULL,
    `failedAt` DATETIME(0) NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `maxAttempts` INTEGER NOT NULL DEFAULT 3,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` DATETIME(0) NOT NULL,

    INDEX `optimization_jobs_status_idx`(`status`),
    INDEX `optimization_jobs_priority_idx`(`priority`),
    INDEX `optimization_jobs_createdAt_idx`(`createdAt`),
    INDEX `optimization_jobs_status_priority_createdAt_idx`(`status`, `priority`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `optimization_iterations_optimizationId_createdAt_idx` ON `optimization_iterations`(`optimizationId`, `createdAt`);

-- CreateIndex
CREATE INDEX `optimization_results_createdAt_idx` ON `optimization_results`(`createdAt`);

-- CreateIndex
CREATE INDEX `optimization_results_status_createdAt_idx` ON `optimization_results`(`status`, `createdAt`);

-- CreateIndex
CREATE INDEX `optimization_results_jobId_idx` ON `optimization_results`(`jobId`);

-- AddForeignKey
ALTER TABLE `optimization_results` ADD CONSTRAINT `optimization_results_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `optimization_jobs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_backups` ADD CONSTRAINT `schedule_backups_optimizationId_fkey` FOREIGN KEY (`optimizationId`) REFERENCES `optimization_results`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
