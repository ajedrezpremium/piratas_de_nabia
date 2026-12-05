# PLAN 2.0 — CRM Piratas de Nabia (Grupo de Empresas)

**Fecha:** 2026-12-05  
**Estado:** En marcha (V2.0)  
**Cliente:** Piratas de Nabia  
**Contacto principal:** María Jesús Acuña (Administradora) — `susions@isladeons.net`  
**Contacto comercial:** Paulino Ambrosio — `comercial@vioviajes.com`  
**Web:** https://piratasdenabia.com

---

## 1. Contexto real

María Jesús (administradora de Piratas de Nabia) gestiona un **grupo de empresas** y necesita un **CRM con acceso autenticado** para tomar **decisiones diarias en tiempo real**.

V2.0 deja de ser solo una demo de chatbot: pasa a ser la base operativa del CRM del grupo.

## 2. Objetivos V2.0

1. **Un solo lugar** para ver clientes, leads, tareas y estado comercial del grupo.
2. **Acceso seguro con login** (Auth): solo usuarios autorizados.
3. **Visión diaria en tiempo real**: qué entra, qué está pendiente, qué hay que decidir hoy.
4. **Multi-empresa**: datos separados por empresa dentro del mismo grupo.
5. **Registro rápido** desde web / chat / llamada / manual.

---

## 3. Datos CRM iniciales (carga)

**Cliente único (registro inicial):** Piratas de Nabia

| Cliente | Contactos | Email | Rol | Web | Estado | Próxima acción | Fecha |
|---|---|---|---|---|---|---|---|
| Piratas de Nabia | María Jesús Acuña; Paulino Ambrosio | susions@isladeons.net; comercial@vioviajes.com | María Jesús: Administradora / decisora. Paulino: Comercial | https://piratasdenabia.com | En curso | Configurar CRM V2.0 (auth + empresas + tablero diario) | 2026-12-05 |

**Registro bruto (fuente):**  
`maria jesus acuña, susions@isladeons.net // piratasdenabia.com - comercial@vioviajes.com` (comercial@vioviajes.com = Paulino Ambrosio)

### SQL de carga (Supabase `crm_tasks`)

```sql
-- Ejecutar en Supabase > SQL Editor
INSERT INTO crm_tasks (cliente, proyecto, responsable, estado, proxima_accion, fecha, valor, notes)
VALUES
  (
    'Piratas de Nabia (María Jesús Acuña)',
    'CRM V2.0 - Grupo de empresas (Piratas de Nabia)',
    'María Jesús Acuña',
    'En curso',
    'Definir empresas del grupo y usuarios con acceso (auth)',
    '2026-12-05',
    NULL,
    'Administradora: María Jesús Acuña <susions@isladeons.net> | Comercial: Paulino Ambrosio <comercial@vioviajes.com> | Web: https://piratasdenabia.com | Necesidad: CRM con auth para decisiones diarias en tiempo real (grupo de empresas).'
  );
```

---

## 4. Módulos V2.0 (MVP real)

### 4.1 Auth y usuarios (obligatorio)
- [ ] Supabase Auth (email + contraseña / magic link).
- [ ] Roles: `admin` (María Jesús), `comercial`, `lectura`.
- [ ] Cada usuario pertenece al grupo y puede ver 1 o varias empresas.
- [ ] RLS en todas las tablas (nadie ve datos sin sesión/autorización).
- [ ] Pantallas: `/login`, `/logout`, protección de `/admin/*`.

### 4.2 Multi-empresa (grupo)
- [ ] Tabla `companies` (empresas del grupo).
- [ ] Todas las entidades clave llevan `company_id`.
- [ ] Selector de empresa en el panel ("Todas" / empresa concreta).
- [ ] Alta inicial: Piratas de Nabia + resto de empresas del grupo (datos de María Jesús).

### 4.3 CRM operativo
- [ ] Contactos (`crm_contacts`): nombre, empresa, cargo, email, teléfono, web, origen.
- [ ] Tareas/oportunidades (`crm_tasks`): estado, responsable, próxima acción, fecha, valor, notas.
- [ ] Leads entrantes (`leads`): web/chat/teléfono/WhatsApp, asignación y seguimiento.
- [ ] Estados: `Nuevo`, `Contactado`, `Presupuesto`, `Reserva confirmada`, `Cerrado`, `Perdido`.
- [ ] Vista "Mi día": tareas de hoy, vencidas, leads nuevas, sin respuesta >24h.

### 4.4 Tablero de decisiones (tiempo real)
- [ ] Dashboard `/admin` con métricas del día/semana/mes.
- [ ] KPIs: leads nuevos hoy, tareas pendientes hoy, reservas confirmadas, importe en pipeline, tasa de respuesta.
- [ ] Actualización en tiempo real (Supabase Realtime) al entrar un lead/tarea nueva.
- [ ] Filtros por empresa, responsable, estado y fecha.
- [ ] Lista de "acciones urgentes" (vencidas / sin asignar / alto valor).

### 4.5 Captación (canales)
- [ ] Formulario web → crea lead + tarea automática.
- [ ] Chat web → detecta intención y registra lead en CRM.
- [ ] WhatsApp click-to-chat con mensaje pre-rellenado.
- [ ] Notificación interna (email/aviso en panel) cuando entra un lead.

---

## 5. Modelo de datos V2.0 (Supabase/Postgres)

```sql
-- Empresas del grupo
CREATE TABLE IF NOT EXISTS companies (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Perfiles de usuario (ligados a Supabase Auth)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT,
  role TEXT DEFAULT 'lectura' CHECK (role IN ('admin','comercial','lectura')),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Membresía usuario <-> empresa
CREATE TABLE IF NOT EXISTS company_members (
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'lectura',
  PRIMARY KEY (user_id, company_id)
);

-- Contactos CRM
CREATE TABLE IF NOT EXISTS crm_contacts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES companies(id),
  nombre TEXT NOT NULL,
  cargo TEXT,
  email TEXT,
  telefono TEXT,
  web TEXT,
  origen TEXT DEFAULT 'manual',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Tareas / oportunidades (compatible con API actual)
CREATE TABLE IF NOT EXISTS crm_tasks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES companies(id),
  contact_id UUID REFERENCES crm_contacts(id),
  cliente TEXT NOT NULL,
  proyecto TEXT DEFAULT '',
  responsable TEXT DEFAULT '',
  estado TEXT DEFAULT 'Nuevo',
  proxima_accion TEXT DEFAULT '',
  fecha DATE,
  valor NUMERIC(12,2),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Leads entrantes
CREATE TABLE IF NOT EXISTS leads (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES companies(id),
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
  assigned_to UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT now()
);
```

> Nota: mantener compatibilidad con el endpoint actual `/api/crm` (`crm_tasks`) mientras se migra al modelo completo.

---

## 6. Sprints (arranque V2.0)

### Sprint 1 (hoy - 2 días) — Base segura
- Crear proyecto/tablas en Supabase y ejecutar seed CRM.
- Activar Supabase Auth y crear usuario admin para María Jesús.
- Definir empresas del grupo (lista real) y cargar Piratas de Nabia.
- RLS básica: solo usuarios autenticados del grupo.

**Entregable:** login funcionando + CRM con datos reales.

### Sprint 2 (2-4 días) — Tablero diario
- Pantalla `/admin` con "Mi día": tareas hoy, vencidas, leads nuevos.
- CRUD de tareas/contactos.
- Filtro por empresa y responsable.
- Realtime en nuevas tareas/leads.

**Entregable:** María Jesús puede tomar decisiones diarias desde el panel.

### Sprint 3 (3-5 días) — Captación conectada
- Formulario web + `/api/leads` + creación automática de tarea.
- Chat conectado a lead/CRM.
- Notificación por email al entrar un lead.

**Entregable:** cada lead entra, se ve y se asigna.

### Sprint 4 (2-3 días) — Cierre y operación
- Revisión de datos reales con María Jesús.
- Ajustes de estados/responsables/empresas.
- Despliegue Vercel + variables + handoff.

**Entregable:** CRM V2.0 en uso diario.

---

## 7. KPIs diarios (para María Jesús)

| KPI | Lectura |
|---|---|
| Leads nuevos hoy | ¿entra demanda? |
| Leads sin responder > 24h | ¿se nos escapa dinero? |
| Tareas vencidas | ¿qué está bloqueado? |
| Presupuestos pendientes | ¿qué hay que cerrar hoy? |
| Reservas confirmadas (semana) | ¿cómo vamos? |
| Importe en pipeline | previsión a corto plazo |
| Rendimiento por empresa | qué empresa del grupo tira más |

## 8. Decisiones que habilita el CRM (tiempo real)

- Qué lead atender primero (valor/urgencia).
- Qué empresa necesita apoyo comercial hoy.
- Qué tareas están bloqueando cierres.
- Si falta seguimiento comercial (SLA de respuesta).
- Qué rutas/servicios generan más demanda.

---

## 9. Checklist de arranque (V2.0)

- [ ] Cliente Piratas de Nabia cargado en CRM (1 registro, 2 contactos).
- [ ] Usuario admin creado para María Jesús (Auth).
- [ ] Empresas del grupo definidas y cargadas.
- [ ] Login + `/admin` protegido.
- [ ] Tablero "Mi día" con datos reales.
- [ ] Leads nuevos entran en tiempo real.
- [ ] Despliegue Vercel con variables configuradas.

## 10. Próximo paso inmediato (ahora)

1. Ejecutar `piratasdenabia-demo/supabase/seed_crm.sql` en Supabase.
2. Activar Auth y crear usuario para María Jesús (`susions@isladeons.net`).
3. Confirmar el listado de empresas del grupo (nombres) para cargarlas en `companies`.
4. Levantar `/admin` con login + tablero "Mi día" (Sprint 1-2).
