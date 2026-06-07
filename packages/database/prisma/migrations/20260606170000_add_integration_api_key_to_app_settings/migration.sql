ALTER TABLE `app_settings`
    ADD COLUMN `integrationApiKeyHash` VARCHAR(64) NULL,
    ADD COLUMN `integrationApiKeyPrefix` VARCHAR(24) NULL,
    ADD COLUMN `integrationApiKeyLastFour` VARCHAR(4) NULL,
    ADD COLUMN `integrationApiKeyCreatedAt` DATETIME(0) NULL,
    ADD COLUMN `integrationApiKeyLastUsedAt` DATETIME(0) NULL;
