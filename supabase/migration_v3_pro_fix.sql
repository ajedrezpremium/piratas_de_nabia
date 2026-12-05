-- Fix: el trigger de auditoría referencia leads.assigned_to.
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS leads_assigned_idx ON public.leads (assigned_to);

-- Permite que un comercial se asigne/desasigne leads de su empresa.
DROP POLICY IF EXISTS leads_update_assigned ON public.leads;
CREATE POLICY leads_update_assigned ON public.leads
  FOR UPDATE TO authenticated
  USING (public.is_company_member(company_id))
  WITH CHECK (public.is_company_member(company_id));
