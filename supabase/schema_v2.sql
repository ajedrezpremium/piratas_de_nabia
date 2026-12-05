-- ============================================================
-- PIRATAS DE NABIA — CRM V2.0 (Grupo de Empresas)
-- Ejecutar completo en Supabase > SQL Editor
-- Idempotente: se puede ejecutar varias veces.
-- ============================================================

-- 0. Extensiones
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- 1. EMPRESAS DEL GRUPO
-- ============================================================
CREATE TABLE IF NOT EXISTS public.companies (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 2. PERFILES (ligados a Supabase Auth)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT,
  role TEXT DEFAULT 'lectura' CHECK (role IN ('admin','comercial','lectura')),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 3. MEMBRESÍA USUARIO <-> EMPRESA
-- ============================================================
CREATE TABLE IF NOT EXISTS public.company_members (
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'lectura' CHECK (role IN ('admin','comercial','lectura')),
  PRIMARY KEY (user_id, company_id)
);

-- ============================================================
-- 4. CONTACTOS CRM
-- ============================================================
CREATE TABLE IF NOT EXISTS public.crm_contacts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  cargo TEXT,
  email TEXT,
  telefono TEXT,
  web TEXT,
  origen TEXT DEFAULT 'manual',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 5. TAREAS / OPORTUNIDADES
-- Compatible con la tabla creada en PLAN 1.0 (se añaden columnas).
-- ============================================================
CREATE TABLE IF NOT EXISTS public.crm_tasks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  cliente TEXT NOT NULL,
  proyecto TEXT DEFAULT '',
  responsable TEXT DEFAULT '',
  estado TEXT DEFAULT 'Nuevo',
  proxima_accion TEXT DEFAULT '',
  fecha TEXT DEFAULT '',
  valor TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.crm_tasks ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.crm_tasks ADD COLUMN IF NOT EXISTS contact_id UUID REFERENCES public.crm_contacts(id) ON DELETE SET NULL;

-- ============================================================
-- 6. LEADS ENTRANTES
-- ============================================================
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  nombre TEXT,
  email TEXT,
  telefono TEXT,
  ruta_interes TEXT,
  fecha_deseada DATE,
  personas INT,
  mensaje TEXT,
  idioma TEXT DEFAULT 'es',
  origen TEXT DEFAULT 'web',
  estado TEXT DEFAULT 'Nuevo',
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- 7. updated_at automático
-- ============================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_crm_tasks_updated ON public.crm_tasks;
CREATE TRIGGER trg_crm_tasks_updated
BEFORE UPDATE ON public.crm_tasks
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- 8. Perfil automático al crear usuario en Auth
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    'lectura'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- 9. Helpers de autorización
-- ============================================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_company_member(cid UUID)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_admin()
      OR EXISTS (
        SELECT 1 FROM public.company_members
        WHERE company_id = cid AND user_id = auth.uid()
      );
$$;

-- ============================================================
-- 10. RLS
-- ============================================================
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- Limpiar políticas previas (idempotente)
DROP POLICY IF EXISTS companies_select ON public.companies;
DROP POLICY IF EXISTS companies_admin_all ON public.companies;
DROP POLICY IF EXISTS profiles_select ON public.profiles;
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
DROP POLICY IF EXISTS profiles_admin_all ON public.profiles;
DROP POLICY IF EXISTS members_select ON public.company_members;
DROP POLICY IF EXISTS members_admin_all ON public.company_members;
DROP POLICY IF EXISTS contacts_select ON public.crm_contacts;
DROP POLICY IF EXISTS contacts_write ON public.crm_contacts;
DROP POLICY IF EXISTS tasks_select ON public.crm_tasks;
DROP POLICY IF EXISTS tasks_write ON public.crm_tasks;
DROP POLICY IF EXISTS leads_select ON public.leads;
DROP POLICY IF EXISTS leads_write ON public.leads;
DROP POLICY IF EXISTS leads_insert_public ON public.leads;

-- Empresas: miembros ven su empresa; admin ve todas
CREATE POLICY companies_select ON public.companies
  FOR SELECT TO authenticated
  USING (public.is_admin() OR EXISTS (
    SELECT 1 FROM public.company_members cm
    WHERE cm.company_id = companies.id AND cm.user_id = auth.uid()
  ));

CREATE POLICY companies_admin_all ON public.companies
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Perfiles: cada uno ve el suyo; admin ve todos
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_admin());

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY profiles_admin_all ON public.profiles
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Membresías
CREATE POLICY members_select ON public.company_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY members_admin_all ON public.company_members
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Contactos
CREATE POLICY contacts_select ON public.crm_contacts
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

CREATE POLICY contacts_write ON public.crm_contacts
  FOR ALL TO authenticated
  USING (public.is_company_member(company_id))
  WITH CHECK (public.is_company_member(company_id));

-- Tareas
CREATE POLICY tasks_select ON public.crm_tasks
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

CREATE POLICY tasks_write ON public.crm_tasks
  FOR ALL TO authenticated
  USING (public.is_company_member(company_id))
  WITH CHECK (public.is_company_member(company_id));

-- Leads: los miembros leen/gestionan; cualquiera puede crear (formulario web)
CREATE POLICY leads_select ON public.leads
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

CREATE POLICY leads_write ON public.leads
  FOR ALL TO authenticated
  USING (public.is_company_member(company_id))
  WITH CHECK (public.is_company_member(company_id));

CREATE POLICY leads_insert_public ON public.leads
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

-- ============================================================
-- 11. SEED: empresa + contactos + tarea inicial
-- ============================================================
INSERT INTO public.companies (name, slug)
VALUES ('Piratas de Nabia', 'piratas-de-nabia')
ON CONFLICT (slug) DO NOTHING;

DO $$
DECLARE
  v_company UUID;
BEGIN
  SELECT id INTO v_company FROM public.companies WHERE slug = 'piratas-de-nabia';

  -- Contactos (evita duplicados por email + empresa)
  INSERT INTO public.crm_contacts (company_id, nombre, cargo, email, web, origen, notes)
  SELECT v_company, 'María Jesús Acuña', 'Administradora', 'susions@isladeons.net', 'https://piratasdenabia.com', 'manual', 'Decisora / administradora del grupo. Contacto principal.'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.crm_contacts WHERE company_id = v_company AND email = 'susions@isladeons.net'
  );

  INSERT INTO public.crm_contacts (company_id, nombre, cargo, email, web, origen, notes)
  SELECT v_company, 'Paulino Ambrosio', 'Comercial', 'comercial@vioviajes.com', 'https://piratasdenabia.com', 'manual', 'Contacto comercial.'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.crm_contacts WHERE company_id = v_company AND email = 'comercial@vioviajes.com'
  );

  -- Tarea inicial (solo si no existe una tarea abierta para el cliente)
  INSERT INTO public.crm_tasks (company_id, cliente, proyecto, responsable, estado, proxima_accion, fecha, valor, notes)
  SELECT
    v_company,
    'Piratas de Nabia (María Jesús Acuña)',
    'CRM V2.0 - Grupo de empresas',
    'María Jesús Acuña',
    'En curso',
    'Definir empresas del grupo y usuarios con acceso (auth)',
    to_char(now(), 'YYYY-MM-DD'),
    '',
    'Administradora: María Jesús Acuña <susions@isladeons.net> | Comercial: Paulino Ambrosio <comercial@vioviajes.com> | Web: https://piratasdenabia.com'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.crm_tasks
    WHERE company_id = v_company AND proyecto = 'CRM V2.0 - Grupo de empresas'
  );
END $$;

-- ============================================================
-- 12. PROMOVER ADMIN (ejecutar tras crear el usuario en Auth)
-- ============================================================
-- 1) Supabase > Authentication > Users > Add user:
--    email: susions@isladeons.net  (contraseña temporal)
-- 2) Ejecutar:
--
-- UPDATE public.profiles SET role = 'admin'
-- WHERE email = 'susions@isladeons.net';
--
-- INSERT INTO public.company_members (user_id, company_id, role)
-- SELECT p.id, c.id, 'admin'
-- FROM public.profiles p, public.companies c
-- WHERE p.email = 'susions@isladeons.net' AND c.slug = 'piratas-de-nabia'
-- ON CONFLICT DO NOTHING;
