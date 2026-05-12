DROP TABLE IF EXISTS `schedule_backups`;

ALTER TABLE `optimization_results`
    DROP INDEX `optimization_results_appliedToSchedule_idx`,
    DROP COLUMN `appliedToSchedule`,
    DROP COLUMN `appliedAt`;
