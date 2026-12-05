-- Seed CRM: contacto inicial Piratas de Nabia
-- Ejecutar en Supabase > SQL Editor

CREATE TABLE IF NOT EXISTS crm_tasks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  cliente TEXT NOT NULL,
  proyecto TEXT DEFAULT '',
  responsable TEXT DEFAULT '',
  estado TEXT DEFAULT 'Contactado',
  proxima_accion TEXT DEFAULT '',
  fecha TEXT DEFAULT '',
  valor TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

INSERT INTO crm_tasks (cliente, proyecto, responsable, estado, proxima_accion, fecha, valor, notes)
VALUES
  (
    'Piratas de Nabia (María Jesús Acuña)',
    'Piratas de Nabia - Demo IA & captación web',
    'Dirección Comercial',
    'Contactado',
    'Enviar demo V2 y propuesta de piloto',
    '2026-12-05',
    '',
    'Contactos: María Jesús Acuña <susions@isladeons.net> | Paulino Ambrosio <comercial@vioviajes.com> | Web: https://piratasdenabia.com | Fuente: dato facilitado manualmente'
  );
