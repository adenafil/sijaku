-- DropForeignKey
ALTER TABLE `schedule_entries` DROP FOREIGN KEY `schedule_entries_optimizationId_fkey`;

-- AddForeignKey
ALTER TABLE `schedule_entries` ADD CONSTRAINT `schedule_entries_optimizationId_fkey` FOREIGN KEY (`optimizationId`) REFERENCES `optimization_results`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
