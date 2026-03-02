-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `emailVerified` BOOLEAN NOT NULL DEFAULT false,
    `image` TEXT NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` DATETIME(0) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sessions` (
    `id` VARCHAR(36) NOT NULL,
    `userId` VARCHAR(36) NOT NULL,
    `token` VARCHAR(255) NOT NULL,
    `expiresAt` DATETIME(0) NOT NULL,
    `ipAddress` VARCHAR(255) NULL,
    `userAgent` TEXT NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` DATETIME(0) NOT NULL,

    UNIQUE INDEX `sessions_token_key`(`token`),
    INDEX `sessions_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `accounts` (
    `id` VARCHAR(36) NOT NULL,
    `userId` VARCHAR(36) NOT NULL,
    `accountId` VARCHAR(255) NOT NULL,
    `providerId` VARCHAR(255) NOT NULL,
    `accessToken` TEXT NULL,
    `refreshToken` TEXT NULL,
    `accessTokenExpiresAt` DATETIME(0) NULL,
    `refreshTokenExpiresAt` DATETIME(0) NULL,
    `scope` TEXT NULL,
    `idToken` TEXT NULL,
    `password` VARCHAR(255) NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` DATETIME(0) NOT NULL,

    INDEX `accounts_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `verifications` (
    `id` VARCHAR(36) NOT NULL,
    `identifier` VARCHAR(255) NOT NULL,
    `value` VARCHAR(255) NOT NULL,
    `expiresAt` DATETIME(0) NOT NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` DATETIME(0) NOT NULL,

    INDEX `verifications_identifier_idx`(`identifier`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `program_studi` (
    `id` VARCHAR(36) NOT NULL,
    `code` VARCHAR(10) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` DATETIME(0) NOT NULL,
    `createdBy` VARCHAR(36) NULL,
    `updatedBy` VARCHAR(36) NULL,

    UNIQUE INDEX `program_studi_code_key`(`code`),
    INDEX `program_studi_code_idx`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `courses` (
    `id` VARCHAR(36) NOT NULL,
    `prodiId` VARCHAR(36) NOT NULL,
    `kelas` VARCHAR(100) NOT NULL,
    `code` VARCHAR(20) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `sks` INTEGER NOT NULL,
    `jenis` ENUM('WAJIB', 'PILIHAN') NOT NULL DEFAULT 'WAJIB',
    `peserta` INTEGER NOT NULL,
    `classType` ENUM('PAGI', 'SORE') NOT NULL DEFAULT 'PAGI',
    `shouldOnTheLab` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` DATETIME(0) NOT NULL,
    `createdBy` VARCHAR(36) NULL,
    `updatedBy` VARCHAR(36) NULL,

    INDEX `courses_code_idx`(`code`),
    INDEX `courses_prodiId_idx`(`prodiId`),
    INDEX `courses_classType_idx`(`classType`),
    INDEX `courses_shouldOnTheLab_idx`(`shouldOnTheLab`),
    UNIQUE INDEX `courses_code_kelas_prodiId_key`(`code`, `kelas`, `prodiId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lecturers` (
    `id` VARCHAR(36) NOT NULL,
    `code` VARCHAR(20) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `prodiId` VARCHAR(36) NOT NULL,
    `transitTime` INTEGER NOT NULL DEFAULT 0,
    `maxDailyPeriods` INTEGER NOT NULL DEFAULT 8,
    `preferredRoom` VARCHAR(255) NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` DATETIME(0) NOT NULL,
    `createdBy` VARCHAR(36) NULL,
    `updatedBy` VARCHAR(36) NULL,

    UNIQUE INDEX `lecturers_code_key`(`code`),
    INDEX `lecturers_code_idx`(`code`),
    INDEX `lecturers_prodiId_idx`(`prodiId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rooms` (
    `id` VARCHAR(36) NOT NULL,
    `code` VARCHAR(20) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `type` ENUM('THEORY', 'LAB_MULTIMEDIA') NOT NULL DEFAULT 'THEORY',
    `capacity` INTEGER NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` DATETIME(0) NOT NULL,
    `createdBy` VARCHAR(36) NULL,
    `updatedBy` VARCHAR(36) NULL,

    UNIQUE INDEX `rooms_code_key`(`code`),
    INDEX `rooms_code_idx`(`code`),
    INDEX `rooms_type_idx`(`type`),
    INDEX `rooms_capacity_idx`(`capacity`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lecturer_research_days` (
    `id` VARCHAR(36) NOT NULL,
    `lecturerId` VARCHAR(36) NOT NULL,
    `day` ENUM('SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU', 'MINGGU') NOT NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `lecturer_research_days_lecturerId_idx`(`lecturerId`),
    INDEX `lecturer_research_days_day_idx`(`day`),
    UNIQUE INDEX `lecturer_research_days_lecturerId_day_key`(`lecturerId`, `day`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lecturer_preferred_times` (
    `id` VARCHAR(36) NOT NULL,
    `lecturerId` VARCHAR(36) NOT NULL,
    `day` ENUM('SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU', 'MINGGU') NOT NULL,
    `startSlot` INTEGER NOT NULL,
    `endSlot` INTEGER NOT NULL,
    `preferenceLevel` ENUM('HIGH', 'MEDIUM', 'LOW') NOT NULL DEFAULT 'HIGH',
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `lecturer_preferred_times_lecturerId_idx`(`lecturerId`),
    INDEX `lecturer_preferred_times_day_idx`(`day`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `course_lecturers` (
    `id` VARCHAR(36) NOT NULL,
    `courseId` VARCHAR(36) NOT NULL,
    `lecturerId` VARCHAR(36) NOT NULL,
    `lecturerType` ENUM('PRIMARY_1', 'PRIMARY_2', 'EXTERNAL_1', 'EXTERNAL_2') NOT NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `course_lecturers_courseId_idx`(`courseId`),
    INDEX `course_lecturers_lecturerId_idx`(`lecturerId`),
    UNIQUE INDEX `course_lecturers_courseId_lecturerId_lecturerType_key`(`courseId`, `lecturerId`, `lecturerType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `course_rooms` (
    `id` VARCHAR(36) NOT NULL,
    `courseId` VARCHAR(36) NOT NULL,
    `roomId` VARCHAR(36) NOT NULL,
    `priority` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `course_rooms_courseId_idx`(`courseId`),
    INDEX `course_rooms_roomId_idx`(`roomId`),
    UNIQUE INDEX `course_rooms_courseId_roomId_key`(`courseId`, `roomId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `course_classes` (
    `id` VARCHAR(36) NOT NULL,
    `courseId` VARCHAR(36) NOT NULL,
    `className` VARCHAR(20) NOT NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `course_classes_courseId_idx`(`courseId`),
    INDEX `course_classes_className_idx`(`className`),
    UNIQUE INDEX `course_classes_courseId_className_key`(`courseId`, `className`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `schedule_entries` (
    `id` VARCHAR(36) NOT NULL,
    `courseId` VARCHAR(36) NOT NULL,
    `lecturerId` VARCHAR(36) NOT NULL,
    `roomId` VARCHAR(36) NOT NULL,
    `day` ENUM('SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU', 'MINGGU') NOT NULL,
    `startSlot` INTEGER NOT NULL,
    `duration` INTEGER NOT NULL,
    `isOptimized` BOOLEAN NOT NULL DEFAULT true,
    `isManualEdit` BOOLEAN NOT NULL DEFAULT false,
    `optimizationId` VARCHAR(36) NULL,
    `conflictInfo` JSON NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` DATETIME(0) NOT NULL,
    `createdBy` VARCHAR(36) NULL,
    `updatedBy` VARCHAR(36) NULL,

    INDEX `schedule_entries_courseId_idx`(`courseId`),
    INDEX `schedule_entries_lecturerId_idx`(`lecturerId`),
    INDEX `schedule_entries_roomId_idx`(`roomId`),
    INDEX `schedule_entries_day_idx`(`day`),
    INDEX `schedule_entries_startSlot_idx`(`startSlot`),
    INDEX `schedule_entries_optimizationId_idx`(`optimizationId`),
    INDEX `schedule_entries_isOptimized_idx`(`isOptimized`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `optimization_results` (
    `id` VARCHAR(36) NOT NULL,
    `userId` VARCHAR(36) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `algorithmType` ENUM('SA', 'TS', 'HYBRID') NOT NULL DEFAULT 'HYBRID',
    `parameters` JSON NOT NULL,
    `initialCost` DECIMAL(10, 4) NULL,
    `finalCost` DECIMAL(10, 4) NULL,
    `improvement` DECIMAL(5, 2) NULL,
    `hardViolations` INTEGER NOT NULL DEFAULT 0,
    `softViolations` INTEGER NOT NULL DEFAULT 0,
    `executionTime` INTEGER NULL,
    `iterations` INTEGER NULL,
    `status` ENUM('RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'RUNNING',
    `errorMessage` TEXT NULL,
    `appliedToSchedule` BOOLEAN NOT NULL DEFAULT false,
    `appliedAt` DATETIME(0) NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updatedAt` DATETIME(0) NOT NULL,

    INDEX `optimization_results_userId_idx`(`userId`),
    INDEX `optimization_results_status_idx`(`status`),
    INDEX `optimization_results_algorithmType_idx`(`algorithmType`),
    INDEX `optimization_results_appliedToSchedule_idx`(`appliedToSchedule`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `optimization_iterations` (
    `id` VARCHAR(36) NOT NULL,
    `optimizationId` VARCHAR(36) NOT NULL,
    `iteration` INTEGER NOT NULL,
    `cost` DECIMAL(10, 4) NOT NULL,
    `temperature` DECIMAL(10, 4) NULL,
    `hardViolations` INTEGER NOT NULL DEFAULT 0,
    `softViolations` INTEGER NOT NULL DEFAULT 0,
    `tabuHits` INTEGER NOT NULL DEFAULT 0,
    `acceptedMove` BOOLEAN NULL,
    `moveType` VARCHAR(50) NULL,
    `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `optimization_iterations_optimizationId_idx`(`optimizationId`),
    INDEX `optimization_iterations_iteration_idx`(`iteration`),
    UNIQUE INDEX `optimization_iterations_optimizationId_iteration_key`(`optimizationId`, `iteration`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `accounts` ADD CONSTRAINT `accounts_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `program_studi` ADD CONSTRAINT `program_studi_createdBy_fkey` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `program_studi` ADD CONSTRAINT `program_studi_updatedBy_fkey` FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `courses` ADD CONSTRAINT `courses_prodiId_fkey` FOREIGN KEY (`prodiId`) REFERENCES `program_studi`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `courses` ADD CONSTRAINT `courses_createdBy_fkey` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `courses` ADD CONSTRAINT `courses_updatedBy_fkey` FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lecturers` ADD CONSTRAINT `lecturers_prodiId_fkey` FOREIGN KEY (`prodiId`) REFERENCES `program_studi`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lecturers` ADD CONSTRAINT `lecturers_createdBy_fkey` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lecturers` ADD CONSTRAINT `lecturers_updatedBy_fkey` FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rooms` ADD CONSTRAINT `rooms_createdBy_fkey` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `rooms` ADD CONSTRAINT `rooms_updatedBy_fkey` FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lecturer_research_days` ADD CONSTRAINT `lecturer_research_days_lecturerId_fkey` FOREIGN KEY (`lecturerId`) REFERENCES `lecturers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lecturer_preferred_times` ADD CONSTRAINT `lecturer_preferred_times_lecturerId_fkey` FOREIGN KEY (`lecturerId`) REFERENCES `lecturers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_lecturers` ADD CONSTRAINT `course_lecturers_courseId_fkey` FOREIGN KEY (`courseId`) REFERENCES `courses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_lecturers` ADD CONSTRAINT `course_lecturers_lecturerId_fkey` FOREIGN KEY (`lecturerId`) REFERENCES `lecturers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_rooms` ADD CONSTRAINT `course_rooms_courseId_fkey` FOREIGN KEY (`courseId`) REFERENCES `courses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_rooms` ADD CONSTRAINT `course_rooms_roomId_fkey` FOREIGN KEY (`roomId`) REFERENCES `rooms`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `course_classes` ADD CONSTRAINT `course_classes_courseId_fkey` FOREIGN KEY (`courseId`) REFERENCES `courses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_entries` ADD CONSTRAINT `schedule_entries_courseId_fkey` FOREIGN KEY (`courseId`) REFERENCES `courses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_entries` ADD CONSTRAINT `schedule_entries_lecturerId_fkey` FOREIGN KEY (`lecturerId`) REFERENCES `lecturers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_entries` ADD CONSTRAINT `schedule_entries_roomId_fkey` FOREIGN KEY (`roomId`) REFERENCES `rooms`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_entries` ADD CONSTRAINT `schedule_entries_optimizationId_fkey` FOREIGN KEY (`optimizationId`) REFERENCES `optimization_results`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_entries` ADD CONSTRAINT `schedule_entries_createdBy_fkey` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `schedule_entries` ADD CONSTRAINT `schedule_entries_updatedBy_fkey` FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `optimization_results` ADD CONSTRAINT `optimization_results_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `optimization_iterations` ADD CONSTRAINT `optimization_iterations_optimizationId_fkey` FOREIGN KEY (`optimizationId`) REFERENCES `optimization_results`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
