-- ============================================================
-- PIRATAS DE NABIA — CRM PRO (V3.3)
-- Informe diario IA
-- ============================================================

CREATE TABLE IF NOT EXISTS public.crm_daily_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  contenido TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS daily_reports_company_idx
  ON public.crm_daily_reports (company_id, fecha DESC);

ALTER TABLE public.crm_daily_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS daily_reports_select ON public.crm_daily_reports;
CREATE POLICY daily_reports_select ON public.crm_daily_reports
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

DROP POLICY IF EXISTS daily_reports_insert ON public.crm_daily_reports
  FOR INSERT TO authenticated
  WITH CHECK (public.is_company_member(company_id));

DROP POLICY IF EXISTS daily_reports_update ON public.crm_daily_reports
  FOR UPDATE TO authenticated
  USING (public.is_company_member(company_id))
  WITH CHECK (public.is_company_member(company_id));

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.crm_daily_reports;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
