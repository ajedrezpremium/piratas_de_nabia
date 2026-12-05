-- ============================================================
-- PIRATAS DE NABIA — CRM PRO (V3.4)
-- NPS post-reserva
-- ============================================================

CREATE TABLE IF NOT EXISTS public.crm_nps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES public.leads(id) ON DELETE CASCADE,
  estado TEXT NOT NULL DEFAULT 'enviado' CHECK (estado IN ('enviado','respondido','omitido')),
  valor INT CHECK (valor IS NULL OR (valor >= 0 AND valor <= 10)),
  comentario TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  responded_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS nps_company_idx ON public.crm_nps (company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS nps_lead_idx ON public.crm_nps (lead_id);

ALTER TABLE public.crm_nps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS nps_select ON public.crm_nps;
CREATE POLICY nps_select ON public.crm_nps
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

DROP POLICY IF EXISTS nps_insert ON public.crm_nps
  FOR INSERT TO authenticated
  WITH CHECK (public.is_company_member(company_id));

DROP POLICY IF EXISTS nps_update ON public.crm_nps
  FOR UPDATE TO authenticated
  USING (public.is_company_member(company_id))
  WITH CHECK (public.is_company_member(company_id));

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.crm_nps;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
