"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  LOST_REASONS,
  RUTAS,
  ORIGENES,
  ESTADOS,
  formatDate,
  formatDateTime,
  formatMoney,
  initials,
  relativeTime,
  statusDot,
  statusTone,
} from "@/lib/crm";
import type { Activity, Lead, NpsRecord, Profile, Template } from "@/lib/crm-types";
import Attachments from "./Attachments";
import AiAssistant from "./AiAssistant";

interface Props {
  lead: Lead;
  companyName: string;
  canWrite: boolean;
  profiles: Profile[];
  onClose: () => void;
  onChanged: () => Promise<void> | void;
  onCreateQuote: (lead: Lead) => void;
  onToast: (message: string, tone?: "ok" | "error") => void;
}

function fillTemplate(text: string, lead: Lead) {
  return text
    .replaceAll("{{nombre}}", lead.nombre || "cliente")
    .replaceAll("{{ruta}}", lead.ruta_interes || "la ruta")
    .replaceAll("{{fecha}}", lead.fecha_deseada ? formatDate(lead.fecha_deseada) : "la fecha acordada")
    .replaceAll("{{personas}}", lead.personas ? String(lead.personas) : "el grupo")
    .replaceAll("{{empresa}}", "Piratas de Nabia");
}

export default function LeadDrawer({
  lead,
  companyName,
  canWrite,
  profiles,
  onClose,
  onChanged,
  onCreateQuote,
  onToast,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [nps, setNps] = useState<NpsRecord | null>(null);
  const [npsBusy, setNpsBusy] = useState(false);
  const [npsValor, setNpsValor] = useState("");
  const [npsComentario, setNpsComentario] = useState("");

  const [form, setForm] = useState({
    nombre: lead.nombre ?? "",
    email: lead.email ?? "",
    telefono: lead.telefono ?? "",
    ruta_interes: lead.ruta_interes ?? "",
    fecha_deseada: lead.fecha_deseada ?? "",
    personas: lead.personas ? String(lead.personas) : "",
    origen: lead.origen ?? "manual",
    estado: lead.estado,
    valor: lead.valor != null ? String(lead.valor) : "",
    tags: (lead.tags ?? []).join(", "),
    lost_reason: lead.lost_reason ?? "",
    next_action: lead.next_action ?? "",
    next_action_at: lead.next_action_at ? lead.next_action_at.slice(0, 16) : "",
    notes: lead.notes ?? "",
    assigned_to: lead.assigned_to ?? "",
  });

  const [templateId, setTemplateId] = useState("");
  const [taskText, setTaskText] = useState("");
  const [taskDate, setTaskDate] = useState("");

  const loadActivities = useCallback(async () => {
    const { data } = await supabase
      .from("crm_activities")
      .select("*")
      .eq("entity_type", "lead")
      .eq("entity_id", lead.id)
      .order("created_at", { ascending: false })
      .limit(60);
    setActivities((data as Activity[]) ?? []);
  }, [lead.id, supabase]);

  useEffect(() => {
    setForm({
      nombre: lead.nombre ?? "",
      email: lead.email ?? "",
      telefono: lead.telefono ?? "",
      ruta_interes: lead.ruta_interes ?? "",
      fecha_deseada: lead.fecha_deseada ?? "",
      personas: lead.personas ? String(lead.personas) : "",
      origen: lead.origen ?? "manual",
      estado: lead.estado,
      valor: lead.valor != null ? String(lead.valor) : "",
      tags: (lead.tags ?? []).join(", "),
      lost_reason: lead.lost_reason ?? "",
      next_action: lead.next_action ?? "",
      next_action_at: lead.next_action_at ? lead.next_action_at.slice(0, 16) : "",
      notes: lead.notes ?? "",
      assigned_to: lead.assigned_to ?? "",
    });
  }, [lead]);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      const [tpl] = await Promise.all([
        lead.company_id
          ? supabase
              .from("crm_templates")
              .select("*")
              .eq("company_id", lead.company_id)
              .order("nombre")
          : Promise.resolve({ data: [] as Template[] }),
        loadActivities(),
      ]);
      if (!alive) return;
      setTemplates((tpl.data as Template[]) ?? []);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [lead.company_id, loadActivities, supabase]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await supabase
        .from("crm_nps")
        .select("*")
        .eq("lead_id", lead.id)
        .order("created_at", { ascending: false })
        .limit(1);
      if (alive) setNps((data as NpsRecord[])[0] ?? null);
    })();
    return () => {
      alive = false;
    };
  }, [lead.id, supabase]);

  async function save(extra?: Partial<typeof form>) {
    if (!canWrite) {
      onToast("Tu perfil es de solo lectura.", "error");
      return;
    }
    const next = { ...form, ...extra };
    if (next.estado === "Perdido" && !next.lost_reason) {
      onToast("Indica el motivo de pérdida antes de guardar.", "error");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("leads")
      .update({
        nombre: next.nombre.trim() || null,
        email: next.email.trim() || null,
        telefono: next.telefono.trim() || null,
        ruta_interes: next.ruta_interes || null,
        fecha_deseada: next.fecha_deseada || null,
        personas: next.personas ? Number(next.personas) : null,
        origen: next.origen || null,
        estado: next.estado,
        valor: next.valor ? Number(next.valor) : null,
        tags: next.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        lost_reason: next.estado === "Perdido" ? next.lost_reason || null : null,
        next_action: next.next_action || null,
        next_action_at: next.next_action_at ? new Date(next.next_action_at).toISOString() : null,
        notes: next.notes || null,
        assigned_to: next.assigned_to || null,
      })
      .eq("id", lead.id);
    setSaving(false);

    if (error) {
      onToast(`No se pudo guardar: ${error.message}`, "error");
      return;
    }
    setForm(next);
    onToast("Ficha actualizada.");
    await loadActivities();
    await onChanged();
  }

  async function logContact(canal: "email" | "whatsapp", summary: string) {
    const { data: userData } = await supabase.auth.getUser();
    await supabase.from("crm_activities").insert({
      company_id: lead.company_id,
      entity_type: "lead",
      entity_id: lead.id,
      action: canal === "email" ? "email_sent" : "whatsapp_sent",
      summary,
      actor_id: userData.user?.id ?? null,
    });
    await loadActivities();
  }

  function sendEmail() {
    const tpl = templates.find((t) => t.id === templateId && t.canal === "email");
    const subject = fillTemplate(tpl?.asunto || "Piratas de Nabia · tu ruta", lead);
    const body = fillTemplate(
      tpl?.cuerpo ||
        "Hola {{nombre}},\n\nGracias por escribirnos. Te confirmo disponibilidad para {{ruta}}.\n\nUn saludo,\nEquipo de Piratas de Nabia",
      lead
    );
    if (!lead.email) {
      onToast("Este lead no tiene email.", "error");
      return;
    }
    window.location.href = `mailto:${lead.email}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;
    void logContact("email", `Email preparado${tpl ? ` · ${tpl.nombre}` : ""}`);
  }

  function sendWhatsApp() {
    const tpl = templates.find((t) => t.id === templateId && t.canal === "whatsapp");
    const body = fillTemplate(
      tpl?.cuerpo ||
        "¡Hola {{nombre}}! Soy del equipo de Piratas de Nabia. Te escribo por tu solicitud para {{ruta}}. ¿Te encaja que te llame hoy?",
      lead
    );
    const digits = (lead.telefono || "").replace(/[^\d]/g, "");
    if (!digits) {
      onToast("Este lead no tiene teléfono.", "error");
      return;
    }
    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(body)}`, "_blank", "noopener");
    void logContact("whatsapp", `WhatsApp preparado${tpl ? ` · ${tpl.nombre}` : ""}`);
  }

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!canWrite) return;
    if (!taskText.trim()) return;
    const { error } = await supabase.from("crm_tasks").insert({
      company_id: lead.company_id,
      cliente: lead.nombre || "Lead sin nombre",
      proyecto: lead.ruta_interes || "Seguimiento",
      estado: "Contactado",
      proxima_accion: taskText.trim(),
      fecha: taskDate || "",
      valor: lead.valor != null ? String(lead.valor) : "",
      notes: `Desde la ficha de ${lead.nombre || "lead"}`,
    });
    if (error) {
      onToast(`No se pudo crear la tarea: ${error.message}`, "error");
      return;
    }
    setTaskText("");
    setTaskDate("");
    onToast("Tarea creada.");
    await loadActivities();
    await onChanged();
  }

  async function sendNps() {
    if (!canWrite) {
      onToast("Tu perfil es de solo lectura.", "error");
      return;
    }
    setNpsBusy(true);
    try {
      const res = await fetch("/api/crm/nps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: lead.id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Error al enviar el NPS");
      setNps(json.nps);
      onToast("Encuesta NPS enviada al lead.");
    } catch (e) {
      onToast(
        `Error del NPS: ${e instanceof Error ? e.message : "error"}`,
        "error"
      );
    } finally {
      setNpsBusy(false);
    }
  }

  async function respondNps() {
    if (!canWrite) {
      onToast("Tu perfil es de solo lectura.", "error");
      return;
    }
    const valor = Number(npsValor);
    if (Number.isNaN(valor) || valor < 0 || valor > 10) {
      onToast("Selecciona una puntuación entre 0 y 10.", "error");
      return;
    }
    setNpsBusy(true);
    try {
      const res = await fetch("/api/crm/nps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: lead.id, valor, comentario: npsComentario }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Error al guardar la respuesta");
      setNps(json.nps);
      setNpsComentario("");
      onToast("Respuesta NPS registrada.");
    } catch (e) {
      onToast(
        `Error del NPS: ${e instanceof Error ? e.message : "error"}`,
        "error"
      );
    } finally {
      setNpsBusy(false);
    }
  }

  const score = Number(lead.score) || 0;
  const slaHours =
    lead.first_response_at || lead.estado !== "Nuevo"
      ? null
      : (Date.now() - new Date(lead.created_at).getTime()) / 3600000;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Cerrar ficha"
        onClick={onClose}
        className="absolute inset-0 bg-navy-900/50 backdrop-blur-sm"
      />
      <aside className="relative flex h-full w-full max-w-2xl flex-col overflow-hidden bg-slate-50 shadow-2xl">
        <header className="border-b border-slate-200 bg-white px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-navy-900 text-sm font-bold text-white">
                {initials(lead.nombre)}
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-navy-900">
                  {lead.nombre || "Lead sin nombre"}
                </h2>
                <p className="truncate text-xs text-slate-500">
                  {companyName} · Alta {relativeTime(lead.created_at)} · {lead.origen || "manual"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-sm text-slate-500 hover:bg-slate-100"
            >
              Cerrar ✕
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusTone(form.estado)}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${statusDot(form.estado)}`} />
              {form.estado}
            </span>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                score >= 60
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : score >= 30
                    ? "border-amber-200 bg-amber-50 text-amber-700"
                    : "border-slate-200 bg-slate-50 text-slate-500"
              }`}
              title="Prioridad calculada por grupo, fechas, ruta y canal"
            >
              Prioridad {score}
            </span>
            {lead.valor ? (
              <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700">
                {formatMoney(lead.valor)}
              </span>
            ) : null}
            {slaHours != null && slaHours >= 1 && (
              <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
                Sin respuesta {Math.round(slaHours)} h
              </span>
            )}
          </div>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Datos */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Datos del lead
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void save()}
                  disabled={saving || !canWrite}
                  className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
                >
                  {saving ? "Guardando…" : "Guardar"}
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-500">
                Nombre
                <input
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  disabled={!canWrite}
                />
              </label>
              <label className="text-xs font-semibold text-slate-500">
                Email
                <input
                  type="email"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  disabled={!canWrite}
                />
              </label>
              <label className="text-xs font-semibold text-slate-500">
                Teléfono
                <input
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                  value={form.telefono}
                  onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                  disabled={!canWrite}
                />
              </label>
              <label className="text-xs font-semibold text-slate-500">
                Ruta de interés
                <select
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                  value={form.ruta_interes}
                  onChange={(e) => setForm({ ...form, ruta_interes: e.target.value })}
                  disabled={!canWrite}
                >
                  <option value="">Sin definir</option>
                  {RUTAS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-500">
                Fecha deseada
                <input
                  type="date"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                  value={form.fecha_deseada}
                  onChange={(e) => setForm({ ...form, fecha_deseada: e.target.value })}
                  disabled={!canWrite}
                />
              </label>
              <label className="text-xs font-semibold text-slate-500">
                Personas
                <input
                  type="number"
                  min="1"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                  value={form.personas}
                  onChange={(e) => setForm({ ...form, personas: e.target.value })}
                  disabled={!canWrite}
                />
              </label>
              <label className="text-xs font-semibold text-slate-500">
                Origen
                <select
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                  value={form.origen}
                  onChange={(e) => setForm({ ...form, origen: e.target.value })}
                  disabled={!canWrite}
                >
                  {ORIGENES.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-500">
                Valor estimado (€)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                  value={form.valor}
                  onChange={(e) => setForm({ ...form, valor: e.target.value })}
                  disabled={!canWrite}
                />
              </label>
              <label className="text-xs font-semibold text-slate-500 sm:col-span-2">
                Etiquetas (separadas por comas)
                <input
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                  value={form.tags}
                  onChange={(e) => setForm({ ...form, tags: e.target.value })}
                  placeholder="grupo, colegio, repetidor, vip"
                  disabled={!canWrite}
                />
              </label>
              <label className="text-xs font-semibold text-slate-500 sm:col-span-2">
                Responsable
                <select
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                  value={form.assigned_to}
                  onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
                  disabled={!canWrite}
                >
                  <option value="">Sin asignar</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>{p.full_name || p.email || p.id}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-500">
                Estado
                <select
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                  value={form.estado}
                  onChange={(e) => setForm({ ...form, estado: e.target.value })}
                  disabled={!canWrite}
                >
                  {ESTADOS.map((e) => (
                    <option key={e} value={e}>{e}</option>
                  ))}
                </select>
              </label>
              {form.estado === "Perdido" && (
                <label className="text-xs font-semibold text-slate-500">
                  Motivo de pérdida
                  <select
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                    value={form.lost_reason}
                    onChange={(e) => setForm({ ...form, lost_reason: e.target.value })}
                    disabled={!canWrite}
                  >
                    <option value="">Selecciona…</option>
                    {LOST_REASONS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className="text-xs font-semibold text-slate-500">
                Próxima acción
                <input
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                  value={form.next_action}
                  onChange={(e) => setForm({ ...form, next_action: e.target.value })}
                  placeholder="Llamar, enviar presupuesto…"
                  disabled={!canWrite}
                />
              </label>
              <label className="text-xs font-semibold text-slate-500">
                Cuándo
                <input
                  type="datetime-local"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                  value={form.next_action_at}
                  onChange={(e) => setForm({ ...form, next_action_at: e.target.value })}
                  disabled={!canWrite}
                />
              </label>
              <label className="text-xs font-semibold text-slate-500 sm:col-span-2">
                Notas internas
                <textarea
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  disabled={!canWrite}
                />
              </label>
            </div>
          </section>

          {/* Acciones rápidas */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              Acciones rápidas
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <select
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                >
                  <option value="">Sin plantilla (mensaje base)</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.canal === "email" ? "✉️" : "💬"} {t.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={sendEmail}
                className="rounded-lg border border-ocean-200 bg-ocean-50 px-3 py-2 text-sm font-semibold text-ocean-700 hover:bg-ocean-100"
              >
                ✉️ Preparar email
              </button>
              <button
                type="button"
                onClick={sendWhatsApp}
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                💬 Abrir WhatsApp
              </button>
              <button
                type="button"
                onClick={() => onCreateQuote(lead)}
                className="rounded-lg border border-gold-400/60 bg-gold-400/10 px-3 py-2 text-sm font-semibold text-gold-600 hover:bg-gold-400/20"
              >
                🧾 Crear presupuesto
              </button>
              <a
                href={`tel:${lead.telefono || ""}`}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-center text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                📞 Llamar
              </a>
            </div>

            <form onSubmit={addTask} className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]">
              <input
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-ocean-500 focus:outline-none"
                placeholder="Nueva tarea de seguimiento…"
                value={taskText}
                onChange={(e) => setTaskText(e.target.value)}
                disabled={!canWrite}
              />
              <div className="flex gap-2">
                <input
                  type="date"
                  className="rounded-lg border border-slate-300 px-2 py-2 text-sm text-slate-700"
                  value={taskDate}
                  onChange={(e) => setTaskDate(e.target.value)}
                  disabled={!canWrite}
                />
                <button
                  type="submit"
                  disabled={!canWrite || !taskText.trim()}
                  className="rounded-lg bg-navy-900 px-3 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
                >
                  Añadir
                </button>
              </div>
            </form>
          </section>

          <AiAssistant
            key={lead.id}
            lead={lead}
            canWrite={canWrite}
            onToast={onToast}
          />

          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Encuesta NPS · post-reserva
              </h3>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                  nps?.estado === "respondido"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : nps?.estado === "enviado"
                      ? "border-sky-200 bg-sky-50 text-sky-700"
                      : "border-slate-200 bg-slate-50 text-slate-500"
                }`}
              >
                {nps?.estado ?? "no enviada"}
              </span>
            </div>

            {lead.estado === "Reserva confirmada" ? (
              <button
                type="button"
                onClick={() => void sendNps()}
                disabled={npsBusy || !canWrite}
                className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
              >
                {npsBusy ? "…" : "📝 Enviar encuesta NPS"}
              </button>
            ) : (
              <p className="text-xs text-slate-400">
                La encuesta NPS se activa cuando el lead confirma la reserva.
              </p>
            )}

            {nps?.estado === "respondido" && nps.valor != null && (
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm">
                <p className="font-semibold text-emerald-800">
                  NPS {nps.valor}/10
                </p>
                {nps.comentario ? (
                  <p className="mt-1 text-xs text-emerald-700">{nps.comentario}</p>
                ) : null}
              </div>
            )}

            {canWrite && lead.estado === "Reserva confirmada" && nps?.estado !== "respondido" && (
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={npsValor}
                    onChange={(e) => setNpsValor(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-ocean-500 focus:outline-none"
                  >
                    <option value="">Puntuación…</option>
                    {Array.from({ length: 11 }, (_, i) => i).map((i) => (
                      <option key={i} value={String(i)}>
                        {i} · {"★".repeat(i) + "☆".repeat(Math.max(0, 10 - i))}
                      </option>
                    ))}
                  </select>
                  <input
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-ocean-500 focus:outline-none"
                    placeholder="Comentario (opcional)"
                    value={npsComentario}
                    onChange={(e) => setNpsComentario(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void respondNps()}
                  disabled={npsBusy || !canWrite}
                  className="rounded-lg bg-teal-600 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50 sm:px-4"
                >
                  Guardar respuesta
                </button>
              </div>
            )}
          </section>

          <Attachments
            companyId={lead.company_id}
            entityType="lead"
            entityId={lead.id}
            canWrite={canWrite}
          />

          {/* Timeline */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Historial 360
              </h3>
              <span className="text-[11px] text-slate-400">{activities.length} eventos</span>
            </div>
            {loading ? (
              <p className="text-sm text-slate-400">Cargando historial…</p>
            ) : activities.length === 0 ? (
              <p className="text-sm text-slate-400">
                Aún no hay actividad. Los cambios de estado, valor y contacto aparecerán aquí.
              </p>
            ) : (
              <ol className="relative space-y-3 border-l border-slate-200 pl-4">
                {activities.map((a) => (
                  <li key={a.id} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-ocean-500" />
                    <p className="text-sm text-slate-700">{a.summary || a.action}</p>
                    <p className="text-[11px] text-slate-400">
                      {formatDateTime(a.created_at)} · {a.action}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              Mensaje original
            </h3>
            <p className="whitespace-pre-wrap text-sm text-slate-600">
              {lead.mensaje || "Sin mensaje."}
            </p>
            <p className="mt-3 text-[11px] text-slate-400">
              Creado {formatDateTime(lead.created_at)}
              {lead.first_response_at ? ` · Primera respuesta ${formatDateTime(lead.first_response_at)}` : ""}
            </p>
          </section>
        </div>
      </aside>
    </div>
  );
}
