ALTER TABLE `app_settings`
    ADD COLUMN `setupClaimedAt` DATETIME(0) NULL,
    ADD COLUMN `setupCompletedAt` DATETIME(0) NULL;

-- Existing installations must not be sent through first-run setup again.
UPDATE `app_settings`
SET
    `setupClaimedAt` = NOW(),
    `setupCompletedAt` = NOW(),
    `publicRegistrationEnabled` = FALSE
WHERE `id` = 'general'
  AND EXISTS (SELECT 1 FROM `users` LIMIT 1);
