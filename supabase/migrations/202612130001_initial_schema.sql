-- DataSync Initial Schema Migration
-- Creates the 12 core roster management tables with UUID primary keys,
-- foreign keys, validation constraints, indexes, and updated_at triggers.

-- Shared trigger function to maintain updated_at timestamps automatically
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. pods
CREATE TABLE IF NOT EXISTS public.pods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  lead_employee_id uuid,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. employees
CREATE TABLE IF NOT EXISTS public.employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_code text NOT NULL UNIQUE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  pod_id uuid REFERENCES public.pods(id) ON DELETE SET NULL,
  role_title text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Complete circular optional lead reference on pods -> employees
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'pods_lead_employee_id_fkey'
  ) THEN
    ALTER TABLE public.pods
      ADD CONSTRAINT pods_lead_employee_id_fkey
      FOREIGN KEY (lead_employee_id)
      REFERENCES public.employees(id)
      ON DELETE SET NULL;
  END IF;
END;
$$;

-- 3. brands
CREATE TABLE IF NOT EXISTS public.brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pod_id uuid REFERENCES public.pods(id) ON DELETE SET NULL,
  name text NOT NULL UNIQUE,
  category text,
  resource_mode text NOT NULL DEFAULT 'multi_resource'
    CHECK (resource_mode IN ('single_resource', 'multi_resource')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. processes
CREATE TABLE IF NOT EXISTS public.processes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT processes_brand_name_unique UNIQUE (brand_id, name),
  CONSTRAINT processes_id_brand_unique UNIQUE (id, brand_id)
);

-- 5. assignments (many-to-many employee <-> brand <-> process)
CREATE TABLE IF NOT EXISTS public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  process_id uuid NOT NULL REFERENCES public.processes(id) ON DELETE CASCADE,
  is_primary boolean NOT NULL DEFAULT false,
  allocation_weight numeric(5, 2) NOT NULL DEFAULT 1.00
    CHECK (allocation_weight > 0 AND allocation_weight <= 1.00),
  effective_from date NOT NULL DEFAULT CURRENT_DATE,
  effective_to date,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assignments_effective_dates_check
    CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT assignments_employee_process_effective_unique
    UNIQUE (employee_id, process_id, effective_from),
  CONSTRAINT assignments_process_brand_fkey
    FOREIGN KEY (process_id, brand_id)
    REFERENCES public.processes(id, brand_id)
    ON DELETE CASCADE
);

-- 6. process_rules (process-specific operating calendars & minimum staffing)
CREATE TABLE IF NOT EXISTS public.process_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  process_id uuid NOT NULL REFERENCES public.processes(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  is_operating boolean NOT NULL DEFAULT true,
  minimum_staffing integer NOT NULL DEFAULT 1 CHECK (minimum_staffing >= 0),
  shift_start time,
  shift_end time,
  effective_from date NOT NULL DEFAULT CURRENT_DATE,
  effective_to date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT process_rules_effective_dates_check
    CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT process_rules_operating_window_check
    CHECK (
      is_operating = false
      OR (shift_start IS NOT NULL AND shift_end IS NOT NULL AND shift_end <> shift_start)
    ),
  CONSTRAINT process_rules_unique_day_effective
    UNIQUE (process_id, day_of_week, effective_from)
);

-- 7. employee_availability (weekly offs & shift preferences)
CREATE TABLE IF NOT EXISTS public.employee_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  availability_type text NOT NULL DEFAULT 'AVAILABLE'
    CHECK (availability_type IN ('AVAILABLE', 'WEEKLY_OFF', 'UNAVAILABLE', 'PREFERRED')),
  is_mandatory boolean NOT NULL DEFAULT true,
  preferred_start time,
  preferred_end time,
  effective_from date NOT NULL DEFAULT CURRENT_DATE,
  effective_to date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employee_availability_effective_dates_check
    CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT employee_availability_window_check
    CHECK (
      (preferred_start IS NULL AND preferred_end IS NULL)
      OR (preferred_start IS NOT NULL AND preferred_end IS NOT NULL AND preferred_end <> preferred_start)
    ),
  CONSTRAINT employee_availability_unique_day_effective
    UNIQUE (employee_id, day_of_week, effective_from)
);

-- 8. leave_requests (leaves and comp-offs)
CREATE TABLE IF NOT EXISTS public.leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  leave_type text NOT NULL
    CHECK (leave_type IN ('ANNUAL', 'SICK', 'CASUAL', 'COMP_OFF', 'UNPAID')),
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  reason text,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_requests_date_range_check CHECK (end_date >= start_date)
);

-- 9. public_holidays (global or brand-scoped holidays)
CREATE TABLE IF NOT EXISTS public.public_holidays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  holiday_date date NOT NULL,
  brand_id uuid REFERENCES public.brands(id) ON DELETE CASCADE,
  is_mandatory_off boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 10. roster_months
CREATE TABLE IF NOT EXISTS public.roster_months (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  roster_year integer NOT NULL CHECK (roster_year BETWEEN 2020 AND 2100),
  roster_month smallint NOT NULL CHECK (roster_month BETWEEN 1 AND 12),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'validated', 'published', 'archived')),
  generated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  published_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  published_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT roster_months_year_month_unique UNIQUE (roster_year, roster_month)
);

-- 11. roster_entries
CREATE TABLE IF NOT EXISTS public.roster_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  roster_month_id uuid NOT NULL REFERENCES public.roster_months(id) ON DELETE CASCADE,
  roster_date date NOT NULL,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  brand_id uuid REFERENCES public.brands(id) ON DELETE SET NULL,
  process_id uuid REFERENCES public.processes(id) ON DELETE SET NULL,
  roster_status text NOT NULL CHECK (
    roster_status IN (
      'WORKING',
      'WEEKLY_OFF',
      'LEAVE',
      'COMP_OFF',
      'PUBLIC_HOLIDAY',
      'NOT_REQUIRED'
    )
  ),
  shift_start time,
  shift_end time,
  source text NOT NULL DEFAULT 'generated' CHECK (source IN ('generated', 'manual')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT roster_entries_working_fields_check CHECK (
    roster_status <> 'WORKING'
    OR (
      brand_id IS NOT NULL
      AND process_id IS NOT NULL
      AND shift_start IS NOT NULL
      AND shift_end IS NOT NULL
      AND shift_end <> shift_start
    )
  ),
  CONSTRAINT roster_entries_process_brand_fkey
    FOREIGN KEY (process_id, brand_id)
    REFERENCES public.processes(id, brand_id)
    ON DELETE SET NULL
);

-- 12. conflict_reports
CREATE TABLE IF NOT EXISTS public.conflict_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  roster_month_id uuid NOT NULL REFERENCES public.roster_months(id) ON DELETE CASCADE,
  conflict_date date NOT NULL,
  severity text NOT NULL CHECK (severity IN ('error', 'warning')),
  conflict_type text NOT NULL CHECK (
    conflict_type IN (
      'overlap',
      'on_leave',
      'weekly_off',
      'public_holiday',
      'unavailable',
      'process_closed',
      'coverage_gap',
      'preference_violation'
    )
  ),
  employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  brand_id uuid REFERENCES public.brands(id) ON DELETE SET NULL,
  process_id uuid REFERENCES public.processes(id) ON DELETE SET NULL,
  roster_entry_id uuid REFERENCES public.roster_entries(id) ON DELETE SET NULL,
  message text NOT NULL,
  resolution_status text NOT NULL DEFAULT 'open'
    CHECK (resolution_status IN ('open', 'acknowledged', 'resolved')),
  resolved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_employees_pod_id ON public.employees (pod_id);
CREATE INDEX IF NOT EXISTS idx_employees_status ON public.employees (status);

CREATE INDEX IF NOT EXISTS idx_brands_pod_id ON public.brands (pod_id);
CREATE INDEX IF NOT EXISTS idx_brands_status ON public.brands (status);

CREATE INDEX IF NOT EXISTS idx_processes_brand_id ON public.processes (brand_id);
CREATE INDEX IF NOT EXISTS idx_processes_status ON public.processes (status);

CREATE INDEX IF NOT EXISTS idx_assignments_employee_id ON public.assignments (employee_id);
CREATE INDEX IF NOT EXISTS idx_assignments_brand_id ON public.assignments (brand_id);
CREATE INDEX IF NOT EXISTS idx_assignments_process_id ON public.assignments (process_id);
CREATE INDEX IF NOT EXISTS idx_assignments_status ON public.assignments (status);

CREATE INDEX IF NOT EXISTS idx_process_rules_process_id ON public.process_rules (process_id);
CREATE INDEX IF NOT EXISTS idx_process_rules_day ON public.process_rules (day_of_week);

CREATE INDEX IF NOT EXISTS idx_employee_availability_emp ON public.employee_availability (employee_id);
CREATE INDEX IF NOT EXISTS idx_employee_availability_type ON public.employee_availability (availability_type);

CREATE INDEX IF NOT EXISTS idx_leave_requests_employee_id ON public.leave_requests (employee_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_dates ON public.leave_requests (start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_leave_requests_status ON public.leave_requests (status);

CREATE INDEX IF NOT EXISTS idx_public_holidays_date ON public.public_holidays (holiday_date);
CREATE INDEX IF NOT EXISTS idx_public_holidays_brand_id ON public.public_holidays (brand_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_public_holidays_global_unique
  ON public.public_holidays (holiday_date, name)
  WHERE brand_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_public_holidays_brand_unique
  ON public.public_holidays (holiday_date, brand_id)
  WHERE brand_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_roster_months_status ON public.roster_months (status);

CREATE INDEX IF NOT EXISTS idx_roster_entries_month_date ON public.roster_entries (roster_month_id, roster_date);
CREATE INDEX IF NOT EXISTS idx_roster_entries_employee_date ON public.roster_entries (employee_id, roster_date);
CREATE INDEX IF NOT EXISTS idx_roster_entries_process_date ON public.roster_entries (process_id, roster_date);
CREATE INDEX IF NOT EXISTS idx_roster_entries_status ON public.roster_entries (roster_status);

CREATE INDEX IF NOT EXISTS idx_conflict_reports_month ON public.conflict_reports (roster_month_id);
CREATE INDEX IF NOT EXISTS idx_conflict_reports_severity ON public.conflict_reports (severity);
CREATE INDEX IF NOT EXISTS idx_conflict_reports_status ON public.conflict_reports (resolution_status);
CREATE INDEX IF NOT EXISTS idx_conflict_reports_date ON public.conflict_reports (conflict_date);

-- Updated_at triggers for all 12 tables
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'pods',
    'employees',
    'brands',
    'processes',
    'assignments',
    'process_rules',
    'employee_availability',
    'leave_requests',
    'public_holidays',
    'roster_months',
    'roster_entries',
    'conflict_reports'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl,
      tbl
    );
  END LOOP;
END;
$$;
