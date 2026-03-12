ALTER TABLE tasks ADD COLUMN recurrence_type TEXT;
ALTER TABLE tasks ADD COLUMN recurrence_value INTEGER;
ALTER TABLE tasks DROP COLUMN recurrence_datetime;