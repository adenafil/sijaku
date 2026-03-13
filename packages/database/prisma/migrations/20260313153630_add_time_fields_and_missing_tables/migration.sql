-- AlterTable
ALTER TABLE `schedule_entries` ADD COLUMN `endTime` VARCHAR(10) NULL,
    ADD COLUMN `startTime` VARCHAR(10) NULL;

-- CreateTable
CREATE TABLE `optimization_operator_stats` (
    `id` VARCHAR(36) NOT NULL,
    `optimizationId` VARCHAR(36) NOT NULL,
    `operatorName` VARCHAR(100) NOT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `improvements` INTEGER NOT NULL DEFAULT 0,
    `accepted` INTEGER NOT NULL DEFAULT 0,
    `successRate` DECIMAL(5, 2) NOT NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` DATETIME(0) NOT NULL,

    INDEX `optimization_operator_stats_optimizationId_idx`(`optimizationId`),
    UNIQUE INDEX `optimization_operator_stats_optimizationId_operatorName_key`(`optimizationId`, `operatorName`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `optimization_violations` (
    `id` VARCHAR(36) NOT NULL,
    `optimizationId` VARCHAR(36) NOT NULL,
    `constraintType` VARCHAR(10) NOT NULL,
    `constraintName` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `penalty` DECIMAL(10, 4) NOT NULL DEFAULT 0,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `optimization_violations_optimizationId_idx`(`optimizationId`),
    INDEX `optimization_violations_constraintType_idx`(`constraintType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `optimization_operator_stats` ADD CONSTRAINT `optimization_operator_stats_optimizationId_fkey` FOREIGN KEY (`optimizationId`) REFERENCES `optimization_results`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `optimization_violations` ADD CONSTRAINT `optimization_violations_optimizationId_fkey` FOREIGN KEY (`optimizationId`) REFERENCES `optimization_results`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
