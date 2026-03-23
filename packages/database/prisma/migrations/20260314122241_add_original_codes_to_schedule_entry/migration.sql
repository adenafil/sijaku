-- AlterTable
ALTER TABLE `schedule_entries` ADD COLUMN `courseCode` VARCHAR(50) NULL,
    ADD COLUMN `lecturerCode` VARCHAR(50) NULL,
    ADD COLUMN `roomCode` VARCHAR(50) NULL;

-- CreateIndex
CREATE INDEX `schedule_entries_courseCode_idx` ON `schedule_entries`(`courseCode`);

-- CreateIndex
CREATE INDEX `schedule_entries_lecturerCode_idx` ON `schedule_entries`(`lecturerCode`);

-- CreateIndex
CREATE INDEX `schedule_entries_roomCode_idx` ON `schedule_entries`(`roomCode`);
