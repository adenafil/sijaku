-- Change DayOfWeek enum from Indonesian to English
-- This requires recreating columns with the new enum type in MySQL

-- lecturer_research_days table
ALTER TABLE `lecturer_research_days` 
  MODIFY COLUMN `day` ENUM('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY') NOT NULL;

-- lecturer_preferred_times table  
ALTER TABLE `lecturer_preferred_times`
  MODIFY COLUMN `day` ENUM('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY') NOT NULL;

-- schedule_entries table
ALTER TABLE `schedule_entries`
  MODIFY COLUMN `day` ENUM('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY') NOT NULL;
