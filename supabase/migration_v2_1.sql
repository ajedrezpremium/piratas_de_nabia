-- ============================================================
-- PIRATAS DE NABIA — Migración V2.1
-- Ejecutar después de schema_v2.sql
-- ============================================================

-- 1. RPC pública para crear leads desde la web (sin exponer la tabla)
CREATE OR REPLACE FUNCTION public.create_lead(
  p_nombre TEXT,
  p_email TEXT,
  p_telefono TEXT,
  p_ruta TEXT,
  p_fecha DATE,
  p_personas INT,
  p_mensaje TEXT,
  p_idioma TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company UUID;
  v_id UUID;
BEGIN
  SELECT id INTO v_company
  FROM public.companies
  WHERE slug = 'piratas-de-nabia'
  LIMIT 1;

  IF v_company IS NULL THEN
    RAISE EXCEPTION 'Empresa piratas-de-nabia no configurada';
  END IF;

  INSERT INTO public.leads (
    company_id, nombre, email, telefono, ruta_interes,
    fecha_deseada, personas, mensaje, idioma, origen, estado
  )
  VALUES (
    v_company, p_nombre, p_email, p_telefono, p_ruta,
    p_fecha, p_personas, p_mensaje, COALESCE(p_idioma, 'es'), 'web', 'Nuevo'
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_lead(TEXT, TEXT, TEXT, TEXT, DATE, INT, TEXT, TEXT)
  TO anon, authenticated;

-- 2. Realtime para el panel (idempotente)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.crm_tasks;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.leads;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.crm_contacts;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.crm_tasks REPLICA IDENTITY FULL;
ALTER TABLE public.leads REPLICA IDENTITY FULL;
ALTER TABLE public.crm_contacts REPLICA IDENTITY FULL;

-- 3. Comprobación rápida
-- SELECT table_name FROM information_schema.tables
-- WHERE table_schema = 'public'
-- ORDER BY table_name;
