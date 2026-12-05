-- ============================================================
-- PIRATAS DE NABIA — CRM PRO (V3.2)
-- Bandeja IA: borradores de respuesta generados por el agente
-- ============================================================

CREATE TABLE IF NOT EXISTS public.crm_ai_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES public.leads(id) ON DELETE CASCADE,
  canal TEXT NOT NULL DEFAULT 'email' CHECK (canal IN ('email','whatsapp')),
  idioma TEXT NOT NULL DEFAULT 'es',
  contenido TEXT NOT NULL DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','enviado','descartado')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ai_drafts_company_idx
  ON public.crm_ai_drafts (company_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ai_drafts_lead_idx
  ON public.crm_ai_drafts (lead_id);

ALTER TABLE public.crm_ai_drafts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ai_drafts_select ON public.crm_ai_drafts;
CREATE POLICY ai_drafts_select ON public.crm_ai_drafts
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

DROP POLICY IF EXISTS ai_drafts_insert ON public.crm_ai_drafts
  FOR INSERT TO authenticated
  WITH CHECK (public.is_company_member(company_id));

DROP POLICY IF EXISTS ai_drafts_update ON public.crm_ai_drafts
  FOR UPDATE TO authenticated
  USING (public.is_company_member(company_id))
  WITH CHECK (public.is_company_member(company_id));

DROP POLICY IF EXISTS ai_drafts_delete ON public.crm_ai_drafts
  FOR DELETE TO authenticated
  USING (public.is_company_member(company_id));

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.crm_ai_drafts;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
