-- DataSync Availability, Holiday & Process Operating Calendar Extensions
-- 1. Support date-specific availability and temporary unavailability on employee_availability.
-- 2. Support multiple holiday calendars on public_holidays.
-- 3. Support process-specific operating calendar modes (365-day, except holidays,
--    Sundays & holidays off) and date-specific or weekday minimum staffing rules.

-- 1. employee_availability: allow specific_date OR day_of_week
ALTER TABLE public.employee_availability
  ALTER COLUMN day_of_week DROP NOT NULL;

ALTER TABLE public.employee_availability
  ADD COLUMN IF NOT EXISTS specific_date date;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'employee_availability_day_or_date_check'
  ) THEN
    ALTER TABLE public.employee_availability
      ADD CONSTRAINT employee_availability_day_or_date_check
      CHECK (day_of_week IS NOT NULL OR specific_date IS NOT NULL);
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_employee_availability_specific_date
  ON public.employee_availability (employee_id, specific_date)
  WHERE specific_date IS NOT NULL;

-- 2. public_holidays: support different applicable holiday calendars
ALTER TABLE public.public_holidays
  ADD COLUMN IF NOT EXISTS calendar_name text NOT NULL DEFAULT 'GLOBAL';

DROP INDEX IF EXISTS public.idx_public_holidays_global_unique;

CREATE UNIQUE INDEX IF NOT EXISTS idx_public_holidays_calendar_global_unique
  ON public.public_holidays (holiday_date, calendar_name, name)
  WHERE brand_id IS NULL;

-- 3. processes: operating calendar mode & applicable holiday calendar
ALTER TABLE public.processes
  ADD COLUMN IF NOT EXISTS operating_calendar_mode text NOT NULL DEFAULT 'EXCEPT_HOLIDAYS';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'processes_operating_calendar_mode_check'
  ) THEN
    ALTER TABLE public.processes
      ADD CONSTRAINT processes_operating_calendar_mode_check
      CHECK (
        operating_calendar_mode IN (
          'OPERATE_365',
          'EXCEPT_HOLIDAYS',
          'SUNDAYS_AND_HOLIDAYS_OFF'
        )
      );
  END IF;
END;
$$;

ALTER TABLE public.processes
  ADD COLUMN IF NOT EXISTS holiday_calendar text NOT NULL DEFAULT 'GLOBAL';

-- 4. process_rules: allow minimum staffing & operating overrides by specific_date OR day_of_week
ALTER TABLE public.process_rules
  ALTER COLUMN day_of_week DROP NOT NULL;

ALTER TABLE public.process_rules
  ADD COLUMN IF NOT EXISTS specific_date date;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'process_rules_day_or_date_check'
  ) THEN
    ALTER TABLE public.process_rules
      ADD CONSTRAINT process_rules_day_or_date_check
      CHECK (day_of_week IS NOT NULL OR specific_date IS NOT NULL);
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_process_rules_specific_date
  ON public.process_rules (process_id, specific_date)
  WHERE specific_date IS NOT NULL;
