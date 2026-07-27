CREATE TABLE `timetable_shares` (
    `id` VARCHAR(36) NOT NULL,
    `optimizationId` VARCHAR(36) NOT NULL,
    `tokenHash` VARCHAR(64) NOT NULL,
    `tokenPrefix` VARCHAR(16) NOT NULL,
    `pdf` LONGBLOB NOT NULL,
    `filename` VARCHAR(255) NOT NULL,
    `basis` ENUM('class', 'lecturer') NOT NULL,
    `variant` ENUM('color', 'plain') NOT NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `createdBy` VARCHAR(36) NOT NULL,
    `revokedAt` DATETIME(0) NULL,
    `accessCount` INTEGER NOT NULL DEFAULT 0,
    `lastAccessedAt` DATETIME(0) NULL,

    UNIQUE INDEX `timetable_shares_tokenHash_key`(`tokenHash`),
    INDEX `timetable_shares_optimizationId_basis_variant_revokedAt_idx`(`optimizationId`, `basis`, `variant`, `revokedAt`),
    INDEX `timetable_shares_tokenPrefix_idx`(`tokenPrefix`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `timetable_shares`
    ADD CONSTRAINT `timetable_shares_optimizationId_fkey`
    FOREIGN KEY (`optimizationId`) REFERENCES `optimization_results`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `timetable_shares`
    ADD CONSTRAINT `timetable_shares_createdBy_fkey`
    FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;
