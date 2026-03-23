/*
  Warnings:

  - You are about to drop the column `acceptedMove` on the `optimization_iterations` table. All the data in the column will be lost.
  - You are about to drop the column `moveType` on the `optimization_iterations` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `optimization_iterations` DROP COLUMN `acceptedMove`,
    DROP COLUMN `moveType`;
