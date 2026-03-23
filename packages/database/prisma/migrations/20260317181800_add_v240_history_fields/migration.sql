-- AlterTable
ALTER TABLE `optimization_iterations` ADD COLUMN `acceptedMoves` INTEGER NULL DEFAULT 0,
    ADD COLUMN `phase` VARCHAR(20) NULL,
    ADD COLUMN `rejectedMoves` INTEGER NULL DEFAULT 0,
    ADD COLUMN `stagnationCount` INTEGER NULL DEFAULT 0,
    ADD COLUMN `totalReheats` INTEGER NULL DEFAULT 0;
