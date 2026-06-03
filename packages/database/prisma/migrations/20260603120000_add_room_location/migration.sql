ALTER TABLE `rooms`
  ADD COLUMN `location` ENUM('A', 'B') NOT NULL AFTER `name`;
