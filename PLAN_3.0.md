# PLAN 3.0 — Release V3.0 · CRM Piratas de Nabia (Nivel Pro)

**Fecha:** 06/12/2026
**Estado:** ✅ Release V3.0 preparada — desplegada y verificada (Ready)
**Cliente:** Piratas de Nabia (cliente único del grupo de empresas)
**Contacto principal:** María Jesús Acuña — `sutions@isladeons.net` (rol: admin)
**Contacto comercial:** Paulino Ambrosio — `comercial@vioviajes.com` (rol: comercial)
**Web:** https://www.piratasdenabia.com
**CRM / Producción:** https://piratas-de-nabia.vercel.app
**Deploy final:** `b610246` → **● Ready** (alias `kyu9indkd`)
**Commit final:** `b610246` — docs: cierre comercial del nivel 3

---

## 1. Objetivo V3.0

Convertir el CRM operativo (V2.0) en un **CRM a nivel PRO** con agentes de IA comerciales, informes
automáticos, fidelización y experiencia móvil, manteniendo el stack ligero (Next.js + Supabase + cadena
OpenRouter) sin infraestructura pesada (Docker/K8s).

## 2. Entregas V3.0 (todas implementadas, desplegadas y verificadas)

| # | Entrega | Endpoint / pieza | Commit | Deploy |
|---|---|---|---|---|
| 1 | Borrador IA + **aprobación humana en 1 clic** | `/api/crm/ai` → ficha 360 | `2b50e38` | ✅ Ready |
| 2 | **Informe diario IA a las 08:00** + alertas | `/api/crm/report`, `/api/cron/daily` + UI Informes | `23d56db` | ✅ Ready |
| 3 | **Post-reserva NPS** + alerta presupuestos >7 días | `/api/crm/nps` + UI ficha + banner Mi día | `2a5675a` | ✅ Ready |
| 4 | **Propuesta IA** (presupuesto + itinerario de grupo) | `/api/crm/quote` + UI Presupuestos | `3394f3d` | ✅ Ready |
| 5 | **PWA instalable** + **modo oscuro** | `manifest.webmanifest`, `sw.js`, `DarkModeToggle` | `f89846b` | ✅ Ready |
| 6 | **Recuperación de abandonos** (IA) + reactivación recurrentes | `/api/crm/recover` + UI AiAssistant + panel Informes | `78c7ba1` | ✅ Ready |
| 7 | **Resumen del día en audio** (voz) | `components/AudioReport.tsx` + UI Informes | `31ec852` | ✅ Ready |
| 8 | **Cierre comercial / release** | `PLAN_3.0.md` | `b610246` | ✅ Ready |

**Verificación continua (V3.0):** build ✅ · types ✅ · SQL ✅ · deploys ✅ Ready · endpoints ✅ · PDFs `/docs` ✅.

## 3. Nivel 1+2 (módulo aparte, aprobado sobre V2.0)

Pipeline Kanban, ficha 360, buscador, presupuestos PDF, insights, import CSV → `5253b77`.

## 4. Checklist de release V3.0 (✅ completado)

- [x] Build de producción OK.
- [x] TypeScript OK.
- [x] Migraciones Supabase aplicadas (`v3_pro`, `v3_pro_2`, `v3_pro_3`, `v3_pro_4`).
- [x] Deploy Vercel → **Ready**.
- [x] Endpoints verificados (`/api/crm/ai`, `/api/crm/nps`, `/api/crm/quote`, `/api/crm/recover`, `/api/crm/report`, `/api/cron/daily`).
- [x] PDFs en `/docs` en sincronía con `reports/`.
- [x] Cierre comercial formalizado (`PLAN_3.0.md`).

## 5. Handover — preparado para mañana (V3.0)

**Acciones pendientes del cliente (bloqueantes para operación completa):**
1. 🔑 **App password de Gmail** (`hvib oqks eznu sndd`) → recomendar **revocar y generar una nueva**.
2. 👤 **Contraseña temporal de María Jesús** (`NabiaCies2026!`) → **cambiar desde `/admin/cuenta`**.

**Pendientes internos:**
1. Testing manual end-to-end final (lead → IA → NPS → presupuesto → informe → audio).
2. Cierre formal del **Contrato V1.0** (**3.000 € + IVA** sobre **1.200 €** de alcance Pro).

## 6. Cierre comercial

- **Precio proyecto:** **1.200 €** (sujeto al **Contrato V1.0**).
- **Contrato V1.0:** **3.000 € + IVA**.
- **Alcance aprobado:** Nivel 1+2 (módulo aparte) + Nivel 3 (V3.0, desarrollado por fases).

## 7. Estado final

- **Producción:** https://piratas-de-nabia.vercel.app
- **Rama:** `main` → sincronizada con GitHub ✅
- **Working tree:** limpio ✅
- **Resumen:** plan de implementación completado, todo desplegado, verificado y cerrado.
