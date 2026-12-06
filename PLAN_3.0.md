# PLAN 3.0 — CRM Piratas de Nabia (Evolución Nivel 3 · Pro)

**Fecha:** 06/12/2026
**Estado:** ✅ Completado y desplegado en producción
**Cliente:** Piratas de Nabia (cliente único del grupo de empresas)
**Contacto principal:** María Jesús Acuña — `sutions@isladeons.net` (rol: admin)
**Contacto comercial:** Paulino Ambrosio — `comercial@vioviajes.com` (rol: comercial)
**Web:** https://www.piratasdenabia.com
**CRM / Producción:** https://piratas-de-nabia.vercel.app

---

## 1. Objetivo del Nivel 3

Convertir el CRM operativo (V2.0) en un **CRM a nivel PRO** con agentes de IA comerciales, informes
automáticos, fidelización y experiencia móvil, manteniendo el stack ligero (Next.js + Supabase + cadena
OpenRouter) sin infraestructura pesada (Docker/K8s).

## 2. Entregas Nivel 3 (todas implementadas, desplegadas y verificadas)

| # | Entrega | Endpoint / pieza | Commit | Deploy |
|---|---|---|---|---|
| 1 | Borrador IA + **aprobación humana en 1 clic** | `/api/crm/ai` → ficha 360 | `2b50e38` | ✅ Ready |
| 2 | **Informe diario IA a las 08:00** + alertas | `/api/crm/report`, `/api/cron/daily` + UI Informes | `23d56db` | ✅ Ready |
| 3 | **Post-reserva NPS** + alerta presupuestos >7 días | `/api/crm/nps` + UI ficha + banner Mi día | `2a5675a` | ✅ Ready |
| 4 | **Propuesta IA** (presupuesto + itinerario de grupo) | `/api/crm/quote` + UI Presupuestos | `3394f3d` | ✅ Ready |
| 5 | **PWA instalable** + **modo oscuro** | `manifest.webmanifest`, `sw.js`, `DarkModeToggle` | `f89846b` | ✅ Ready |
| 6 | **Recuperación de abandonos** (IA) + reactivación recurrentes | `/api/crm/recover` + UI AiAssistant + panel Informes | `78c7ba1` | ✅ Ready |
| 7 | **Resumen del día en audio** (voz) | `components/AudioReport.tsx` + UI Informes | `31ec852` | ✅ Ready |

**Verificación continua:** build ✅ · types ✅ · SQL ✅ · deploys ✅ Ready · endpoints ✅.

## 3. Nivel 1+2 (módulo aparte, aprobado)

Pipeline Kanban, ficha 360, buscador, presupuestos PDF, insights, import CSV → `5253b77`.

## 4. Cierre comercial

- **Precio proyecto:** **1.200 €** (sujeto al **Contrato V1.0**).
- **Contrato V1.0:** **3.000 € + IVA**.
- **Alcance aprobado:** Nivel 1+2 (módulo aparte) + Nivel 3 (desarrollado por fases sobre la base V2.0).

## 5. Pendiente acción del cliente (credenciales)

- 🔑 **App password de Gmail** (`hvib oqks eznu sndd`) → recomendar **revocar y generar una nueva**.
- 👤 **Contraseña temporal de María Jesús** (`NabiaCies2026!`) → **cambiar desde `/admin/cuenta`**.

## 6. Estado final

- **Producción:** https://piratas-de-nabia.vercel.app
- **Rama:** `main` → sincronizada con GitHub ✅
- **Último commit:** `31ec852` — feat: resumen del dia IA en audio con voz del agente
- **Working tree:** limpio ✅
