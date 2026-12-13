-- Add process_type classification to processes table
-- Supports CS, ACC, NDR, RETENTION, and CUSTOM processes.

ALTER TABLE public.processes
  ADD COLUMN IF NOT EXISTS process_type text NOT NULL DEFAULT 'CUSTOM';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'processes_process_type_check'
  ) THEN
    ALTER TABLE public.processes
      ADD CONSTRAINT processes_process_type_check
      CHECK (process_type IN ('CS', 'ACC', 'NDR', 'RETENTION', 'CUSTOM'));
  END IF;
END;
$$;
