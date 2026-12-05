-- ============================================================
-- PIRATAS DE NABIA — CRM PRO (V3.0)
-- Migración aditiva e idempotente. Ejecutar después de V2.1.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ============================================================
-- 1. LEADS: valor, etiquetas, motivo de pérdida, SLA, scoring
-- ============================================================
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS valor NUMERIC(10,2);
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}';
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS lost_reason TEXT;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS next_action TEXT;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS next_action_at TIMESTAMPTZ;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS score INT DEFAULT 0;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

CREATE INDEX IF NOT EXISTS leads_company_created_idx
  ON public.leads (company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS leads_search_idx
  ON public.leads USING gin (
    (coalesce(nombre, '') || ' ' || coalesce(email, '') || ' ' || coalesce(telefono, '') || ' ' || coalesce(ruta_interes, '')) gin_trgm_ops
  );

-- ============================================================
-- 2. TAREAS: prioridad, vencimiento real, responsable
-- ============================================================
ALTER TABLE public.crm_tasks ADD COLUMN IF NOT EXISTS priority TEXT DEFAULT 'media';
ALTER TABLE public.crm_tasks ADD COLUMN IF NOT EXISTS due_date DATE;
ALTER TABLE public.crm_tasks ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.crm_tasks ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
ALTER TABLE public.crm_tasks ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}';

-- ============================================================
-- 3. CONTACTOS: etiquetas, responsable, última interacción
-- ============================================================
ALTER TABLE public.crm_contacts ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}';
ALTER TABLE public.crm_contacts ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.crm_contacts ADD COLUMN IF NOT EXISTS last_contact_at TIMESTAMPTZ;
ALTER TABLE public.crm_contacts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- ============================================================
-- 4. TIMELINE / AUDITORÍA
-- ============================================================
CREATE TABLE IF NOT EXISTS public.crm_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('lead','task','contact','quote','note')),
  entity_id UUID NOT NULL,
  action TEXT NOT NULL,
  summary TEXT,
  detail JSONB,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS activities_entity_idx
  ON public.crm_activities (entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS activities_company_idx
  ON public.crm_activities (company_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.log_crm_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company UUID;
  v_entity UUID;
  v_type TEXT;
  v_action TEXT := 'updated';
  v_summary TEXT := 'Datos actualizados';
  v_detail JSONB;
BEGIN
  IF TG_TABLE_NAME = 'leads' THEN
    v_type := 'lead';
  ELSIF TG_TABLE_NAME = 'crm_tasks' THEN
    v_type := 'task';
  ELSE
    v_type := 'contact';
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_company := OLD.company_id;
    v_entity := OLD.id;
    v_action := 'deleted';
    v_summary := 'Registro eliminado';
  ELSE
    v_company := NEW.company_id;
    v_entity := NEW.id;

    IF TG_OP = 'INSERT' THEN
      v_action := 'created';
      v_summary := 'Registro creado';
    ELSIF TG_TABLE_NAME = 'leads' THEN
      IF NEW.estado IS DISTINCT FROM OLD.estado THEN
        v_action := 'status_changed';
        v_summary := 'Estado: ' || coalesce(OLD.estado, '—') || ' → ' || coalesce(NEW.estado, '—');
        v_detail := jsonb_build_object('from', OLD.estado, 'to', NEW.estado);
        IF NEW.estado <> 'Nuevo' AND NEW.first_response_at IS NULL THEN
          UPDATE public.leads SET first_response_at = now() WHERE id = NEW.id;
        END IF;
      ELSIF NEW.assigned_to IS DISTINCT FROM OLD.assigned_to THEN
        v_action := 'assigned';
        v_summary := 'Responsable actualizado';
        v_detail := jsonb_build_object('from', OLD.assigned_to, 'to', NEW.assigned_to);
      ELSIF NEW.lost_reason IS DISTINCT FROM OLD.lost_reason AND NEW.lost_reason IS NOT NULL THEN
        v_action := 'lost_reason';
        v_summary := 'Motivo de pérdida: ' || NEW.lost_reason;
      ELSIF NEW.valor IS DISTINCT FROM OLD.valor AND NEW.valor IS NOT NULL THEN
        v_action := 'value_changed';
        v_summary := 'Valor actualizado a ' || NEW.valor || ' €';
      ELSE
        RETURN NEW;
      END IF;
    ELSIF TG_TABLE_NAME = 'crm_tasks' THEN
      IF NEW.estado IS DISTINCT FROM OLD.estado THEN
        v_action := 'status_changed';
        v_summary := 'Tarea: ' || coalesce(OLD.estado, '—') || ' → ' || coalesce(NEW.estado, '—');
      ELSE
        RETURN NEW;
      END IF;
    ELSE
      RETURN NEW;
    END IF;
  END IF;

  INSERT INTO public.crm_activities (company_id, entity_type, entity_id, action, summary, detail, actor_id)
  VALUES (v_company, v_type, v_entity, v_action, v_summary, v_detail, auth.uid());

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_leads_activity ON public.leads;
CREATE TRIGGER trg_leads_activity
AFTER INSERT OR UPDATE OR DELETE ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.log_crm_activity();

DROP TRIGGER IF EXISTS trg_tasks_activity ON public.crm_tasks;
CREATE TRIGGER trg_tasks_activity
AFTER INSERT OR UPDATE OR DELETE ON public.crm_tasks
FOR EACH ROW EXECUTE FUNCTION public.log_crm_activity();

DROP TRIGGER IF EXISTS trg_contacts_activity ON public.crm_contacts;
CREATE TRIGGER trg_contacts_activity
AFTER INSERT OR DELETE ON public.crm_contacts
FOR EACH ROW EXECUTE FUNCTION public.log_crm_activity();

-- updated_at en leads y contactos
DROP TRIGGER IF EXISTS trg_leads_updated ON public.leads;
CREATE TRIGGER trg_leads_updated
BEFORE UPDATE ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_contacts_updated ON public.crm_contacts;
CREATE TRIGGER trg_contacts_updated
BEFORE UPDATE ON public.crm_contacts
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- 5. PRESUPUESTOS
-- ============================================================
CREATE TABLE IF NOT EXISTS public.crm_quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES public.leads(id) ON DELETE SET NULL,
  contact_id UUID REFERENCES public.crm_contacts(id) ON DELETE SET NULL,
  numero TEXT NOT NULL,
  cliente_nombre TEXT NOT NULL,
  cliente_email TEXT,
  cliente_telefono TEXT,
  concepto TEXT,
  notas TEXT,
  validez_dias INT DEFAULT 15,
  iva_pct NUMERIC(5,2) DEFAULT 21,
  estado TEXT DEFAULT 'borrador' CHECK (estado IN ('borrador','enviado','aceptado','rechazado')),
  total NUMERIC(10,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (company_id, numero)
);

CREATE TABLE IF NOT EXISTS public.crm_quote_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id UUID REFERENCES public.crm_quotes(id) ON DELETE CASCADE,
  descripcion TEXT NOT NULL,
  cantidad NUMERIC(10,2) DEFAULT 1,
  precio_unitario NUMERIC(10,2) DEFAULT 0,
  orden INT DEFAULT 0
);

CREATE INDEX IF NOT EXISTS quotes_company_idx ON public.crm_quotes (company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS quote_items_quote_idx ON public.crm_quote_items (quote_id, orden);

CREATE OR REPLACE FUNCTION public.next_quote_number(p_company UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INT;
BEGIN
  SELECT count(*) INTO v_count FROM public.crm_quotes WHERE company_id = p_company;
  RETURN to_char(now(), 'YYYY') || '-' || lpad((v_count + 1)::text, 4, '0');
END;
$$;

GRANT EXECUTE ON FUNCTION public.next_quote_number(UUID) TO authenticated;

DROP TRIGGER IF EXISTS trg_quotes_updated ON public.crm_quotes;
CREATE TRIGGER trg_quotes_updated
BEFORE UPDATE ON public.crm_quotes
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- 6. ADJUNTOS
-- ============================================================
CREATE TABLE IF NOT EXISTS public.crm_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('lead','contact','task','quote')),
  entity_id UUID NOT NULL,
  file_name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  mime_type TEXT,
  size_bytes BIGINT,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS attachments_entity_idx
  ON public.crm_attachments (entity_type, entity_id, created_at DESC);

-- ============================================================
-- 7. PLANTILLAS DE RESPUESTA
-- ============================================================
CREATE TABLE IF NOT EXISTS public.crm_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  canal TEXT DEFAULT 'email' CHECK (canal IN ('email','whatsapp')),
  asunto TEXT,
  cuerpo TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 8. RLS
-- ============================================================
ALTER TABLE public.crm_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_quote_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS activities_select ON public.crm_activities;
CREATE POLICY activities_select ON public.crm_activities
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

DROP POLICY IF EXISTS activities_insert ON public.crm_activities;
CREATE POLICY activities_insert ON public.crm_activities
  FOR INSERT TO authenticated
  WITH CHECK (public.is_company_member(company_id));

DROP POLICY IF EXISTS quotes_all ON public.crm_quotes;
CREATE POLICY quotes_all ON public.crm_quotes
  FOR ALL TO authenticated
  USING (public.is_company_member(company_id))
  WITH CHECK (public.is_company_member(company_id));

DROP POLICY IF EXISTS quote_items_all ON public.crm_quote_items;
CREATE POLICY quote_items_all ON public.crm_quote_items
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.crm_quotes q
    WHERE q.id = quote_id AND public.is_company_member(q.company_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.crm_quotes q
    WHERE q.id = quote_id AND public.is_company_member(q.company_id)
  ));

DROP POLICY IF EXISTS attachments_all ON public.crm_attachments;
CREATE POLICY attachments_all ON public.crm_attachments
  FOR ALL TO authenticated
  USING (public.is_company_member(company_id))
  WITH CHECK (public.is_company_member(company_id));

DROP POLICY IF EXISTS templates_all ON public.crm_templates;
CREATE POLICY templates_all ON public.crm_templates
  FOR ALL TO authenticated
  USING (public.is_company_member(company_id))
  WITH CHECK (public.is_company_member(company_id));

-- ============================================================
-- 9. STORAGE
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('crm-files', 'crm-files', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS crm_files_read ON storage.objects;
CREATE POLICY crm_files_read ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'crm-files');

DROP POLICY IF EXISTS crm_files_write ON storage.objects;
CREATE POLICY crm_files_write ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'crm-files');

DROP POLICY IF EXISTS crm_files_delete ON storage.objects;
CREATE POLICY crm_files_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'crm-files');

-- ============================================================
-- 10. REALTIME
-- ============================================================
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.crm_activities;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.crm_quotes;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.crm_activities REPLICA IDENTITY FULL;
ALTER TABLE public.crm_quotes REPLICA IDENTITY FULL;

-- ============================================================
-- 11. SEMILLAS: plantillas y estados de pipeline
-- ============================================================
INSERT INTO public.crm_templates (company_id, nombre, canal, asunto, cuerpo)
SELECT c.id, 'Primera respuesta · email', 'email',
  'Piratas de Nabia · tu ruta a las Cíes',
  E'Hola {{nombre}},\n\nGracias por escribirnos. Te confirmo que tenemos disponibilidad para {{ruta}} el {{fecha}} para {{personas}} personas.\n\nTe adjunto las opciones y el precio final. Si quieres, te llamo en 10 minutos y lo cerramos.\n\nUn saludo,\nEquipo de Piratas de Nabia'
FROM public.companies c WHERE c.slug = 'piratas-de-nabia'
AND NOT EXISTS (SELECT 1 FROM public.crm_templates t WHERE t.company_id = c.id AND t.nombre = 'Primera respuesta · email');

INSERT INTO public.crm_templates (company_id, nombre, canal, asunto, cuerpo)
SELECT c.id, 'Seguimiento · WhatsApp', 'whatsapp', NULL,
  E'¡Hola {{nombre}}! Soy del equipo de Piratas de Nabia. Te escribo por tu solicitud para {{ruta}}. ¿Te encaja que te llame hoy a las 17:00 y te lo dejo cerrado?'
FROM public.companies c WHERE c.slug = 'piratas-de-nabia'
AND NOT EXISTS (SELECT 1 FROM public.crm_templates t WHERE t.company_id = c.id AND t.nombre = 'Seguimiento · WhatsApp');

INSERT INTO public.crm_templates (company_id, nombre, canal, asunto, cuerpo)
SELECT c.id, 'Grupos y colegios · email', 'email',
  'Propuesta para grupo · Piratas de Nabia',
  E'Hola {{nombre}},\n\nPreparo la propuesta para {{personas}} personas. Para ajustar el presupuesto necesito confirmar:\n\n· Fecha y hora de salida\n· Ruta (Cíes, Ons, San Simón o Ruta del Mejillón)\n· Si necesitáis factura, catering o guía en tierra\n\nCon eso te envío el presupuesto cerrado en menos de 24 h.\n\nUn saludo,\nEquipo de Piratas de Nabia'
FROM public.companies c WHERE c.slug = 'piratas-de-nabia'
AND NOT EXISTS (SELECT 1 FROM public.crm_templates t WHERE t.company_id = c.id AND t.nombre = 'Grupos y colegios · email');

-- ============================================================
-- 12. SCORING automático (temporada, grupo, canal)
-- ============================================================
CREATE OR REPLACE FUNCTION public.lead_score()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v INT := 0;
BEGIN
  IF NEW.personas IS NOT NULL THEN
    IF NEW.personas >= 30 THEN v := v + 40;
    ELSIF NEW.personas >= 10 THEN v := v + 25;
    ELSIF NEW.personas >= 4 THEN v := v + 10;
    END IF;
  END IF;

  IF NEW.fecha_deseada IS NOT NULL AND NEW.fecha_deseada BETWEEN current_date AND current_date + 30 THEN
    v := v + 25;
  END IF;

  IF NEW.ruta_interes IN ('Grupos / eventos', 'Islas Cíes', 'Isla de Ons') THEN
    v := v + 15;
  END IF;

  IF NEW.email IS NOT NULL AND NEW.telefono IS NOT NULL THEN
    v := v + 10;
  END IF;

  IF NEW.origen IN ('web', 'chat') THEN
    v := v + 10;
  END IF;

  NEW.score := v;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lead_score ON public.leads;
CREATE TRIGGER trg_lead_score
BEFORE INSERT OR UPDATE OF personas, fecha_deseada, ruta_interes, email, telefono, origen
ON public.leads
FOR EACH ROW EXECUTE FUNCTION public.lead_score();

-- Recalcular existentes
UPDATE public.leads SET personas = personas WHERE score IS NULL OR score = 0;
