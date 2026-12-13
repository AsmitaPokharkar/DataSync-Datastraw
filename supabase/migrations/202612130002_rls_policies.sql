-- DataSync Row Level Security (RLS) Migration
-- Enables RLS on all 12 application tables and enforces authenticated-only access.
-- Anonymous (anon) callers have no read or write privileges on any table.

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
    -- Enable RLS (deny-by-default for all roles without explicit policies)
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);

    -- Ensure least privilege: revoke anon access explicitly
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon;', tbl);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated;', tbl);

    -- Remove prior policies with matching names if re-run
    EXECUTE format('DROP POLICY IF EXISTS "%I_authenticated_select" ON public.%I;', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS "%I_authenticated_insert" ON public.%I;', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS "%I_authenticated_update" ON public.%I;', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS "%I_authenticated_delete" ON public.%I;', tbl, tbl);

    -- Authenticated user policies using cached (SELECT auth.uid()) evaluation
    EXECUTE format(
      'CREATE POLICY "%I_authenticated_select" ON public.%I FOR SELECT TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);',
      tbl,
      tbl
    );
    EXECUTE format(
      'CREATE POLICY "%I_authenticated_insert" ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) IS NOT NULL);',
      tbl,
      tbl
    );
    EXECUTE format(
      'CREATE POLICY "%I_authenticated_update" ON public.%I FOR UPDATE TO authenticated USING ((SELECT auth.uid()) IS NOT NULL) WITH CHECK ((SELECT auth.uid()) IS NOT NULL);',
      tbl,
      tbl
    );
    EXECUTE format(
      'CREATE POLICY "%I_authenticated_delete" ON public.%I FOR DELETE TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);',
      tbl,
      tbl
    );
  END LOOP;
END;
$$;
