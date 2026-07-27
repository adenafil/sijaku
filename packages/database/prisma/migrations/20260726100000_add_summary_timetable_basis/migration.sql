ALTER TABLE `timetable_shares`
    MODIFY `basis` ENUM('class', 'lecturer', 'summary') NOT NULL;
