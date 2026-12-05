"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { AiDraft, Lead } from "@/lib/crm-types";

const LANGS: { value: string; label: string }[] = [
  { value: "es", label: "ES · Español" },
  { value: "en", label: "EN · English" },
  { value: "pt", label: "PT · Portugués" },
  { value: "fr", label: "FR · Francés" },
  { value: "de", label: "DE · Alemán" },
];

interface Props {
  lead: Lead;
  canWrite: boolean;
  onToast: (message: string, tone?: "ok" | "error") => void;
}

export default function AiAssistant({ lead, canWrite, onToast }: Props) {
  const supabase = createClient();
  const [drafts, setDrafts] = useState<AiDraft[]>([]);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [canal, setCanal] = useState<"email" | "whatsapp">("email");
  const [idioma, setIdioma] = useState("es");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);

  const loadDrafts = useCallback(async () => {
    const { data } = await supabase
      .from("crm_ai_drafts")
      .select("*")
      .eq("lead_id", lead.id)
      .order("created_at", { ascending: false })
      .limit(10);
    setDrafts((data as AiDraft[]) ?? []);
  }, [lead.id, supabase]);

  useEffect(() => {
    void loadDrafts();
  }, [loadDrafts]);

  async function generate() {
    if (!canWrite) {
      onToast("Tu perfil es de solo lectura.", "error");
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch("/api/crm/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: lead.id, idioma, canal }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Error al generar el borrador");
      setContent(json.draft?.contenido ?? content);
      setDraftId(json.draft?.id ?? null);
      setGenerating(false);
      await loadDrafts();
      onToast("El agente ha redactado una respuesta.");
    } catch (e) {
      setGenerating(false);
      onToast(
        `Error del agente: ${e instanceof Error ? e.message : "error"}`,
        "error"
      );
    }
  }

  async function generateRecovery() {
    if (!canWrite) {
      onToast("Tu perfil es de solo lectura.", "error");
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch("/api/crm/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: lead.id, idioma, canal }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Error al redactar la recuperacion");
      setContent(json.draft?.contenido ?? content);
      setDraftId(json.draft?.id ?? null);
      setGenerating(false);
      await loadDrafts();
      onToast("Recordatorio de recuperacion redactado.");
    } catch (e) {
      setGenerating(false);
      onToast(
        `Error redactando recuperacion: ${e instanceof Error ? e.message : "error"}`,
        "error"
      );
    }
  }

  async function saveDraft() {
    if (!canWrite) {
      onToast("Tu perfil es de solo lectura.", "error");
      return;
    }
    if (!content.trim()) {
      onToast("Escribe o genera el contenido antes de guardar.", "error");
      return;
    }
    setSaving(true);
    const payload = { contenido: content.trim(), canal, idioma };
    if (draftId) {
      const { error } = await supabase
        .from("crm_ai_drafts")
        .update(payload)
        .eq("id", draftId);
      if (error) {
        setSaving(false);
        onToast(`No se pudo guardar el borrador: ${error.message}`, "error");
        return;
      }
    } else {
      const { data, error } = await supabase
        .from("crm_ai_drafts")
        .insert({
          company_id: lead.company_id,
          lead_id: lead.id,
          ...payload,
        })
        .select()
        .single();
      if (error) {
        setSaving(false);
        onToast(`No se pudo guardar el borrador: ${error.message}`, "error");
        return;
      }
      if (data) setDraftId(data.id);
    }
    setSaving(false);
    await loadDrafts();
    onToast("Borrador guardado.");
  }

  async function sendDraft() {
    if (!canWrite) {
      onToast("Tu perfil es de solo lectura.", "error");
      return;
    }
    if (!content.trim()) {
      onToast("Redacta o genera el contenido antes de enviar.", "error");
      return;
    }
    if (canal === "email" && !lead.email) {
      onToast("El lead no tiene email de contacto.", "error");
      return;
    }
    if (canal === "whatsapp") {
      const digits = (lead.telefono ?? "").replace(/[^\d]/g, "");
      if (digits.length < 6) {
        onToast("El lead no tiene teléfono de WhatsApp.", "error");
        return;
      }
    }

    setSending(true);

    // 1. Marcar el borrador como enviado.
    if (draftId) {
      const { error: updErr } = await supabase
        .from("crm_ai_drafts")
        .update({ estado: "enviado" })
        .eq("id", draftId);
      if (updErr) {
        setSending(false);
        onToast(`No se pudo actualizar el borrador: ${updErr.message}`, "error");
        return;
      }
    }

    // 2. Registrar la primera respuesta en el historial del lead.
    const { data: userData } = await supabase.auth.getUser();
    const action = canal === "email" ? "email_sent" : "whatsapp_sent";
    await supabase.from("crm_activities").insert({
      company_id: lead.company_id,
      entity_type: "lead",
      entity_id: lead.id,
      action,
      summary: `${canal === "email" ? "Email" : "WhatsApp"} aprobado por comercial · respuesta IA: "${content.trim().slice(0, 90)}"`,
      actor_id: userData.user?.id ?? null,
    });

    const { error: leadErr } = await supabase
      .from("leads")
      .update({
        first_response_at: new Date().toISOString(),
        estado: "Contactado",
      })
      .eq("id", lead.id);
    if (leadErr) {
      setSending(false);
      onToast(`No se pudo actualizar el lead: ${leadErr.message}`, "error");
      return;
    }

    setSending(false);
    onToast("Respuesta aprobada y enviada. Lead marcado como contactado.");

    // 3. Abrir cliente de correo / WhatsApp con el borrador final.
    if (canal === "email") {
      if (lead.email) {
        window.location.href = `mailto:${lead.email}?subject=${encodeURIComponent(
          "Piratas de Nabia · tu ruta a las Cíes"
        )}&body=${encodeURIComponent(content.trim())}`;
      }
    } else {
      const digits = (lead.telefono ?? "").replace(/[^\d]/g, "");
      window.open(
        `https://wa.me/${digits}?text=${encodeURIComponent(content.trim())}`,
        "_blank",
        "noopener,noreferrer"
      );
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Bandeja IA · respuesta al prospecto
        </h3>
        <span className="rounded-full border border-gold-400/60 bg-gold-400/10 px-2 py-0.5 text-[10px] font-semibold text-gold-600">
          aprobación humana
        </span>
      </div>

      <button
        type="button"
        onClick={() => void generate()}
        disabled={!canWrite || generating}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-gold-400/60 bg-gold-400/10 px-4 py-2.5 text-sm font-semibold text-gold-700 transition-colors hover:bg-gold-400/20 disabled:opacity-50"
      >
        <span>{generating ? "🤖 Redactando…" : "🤖 Generar respuesta con el agente"}</span>
      </button>

      {lead.estado === "Presupuesto" && (
        <button
          type="button"
          onClick={() => void generateRecovery()}
          disabled={!canWrite || generating}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-teal-400/60 bg-teal-400/10 px-4 py-2.5 text-sm font-semibold text-teal-700 transition-colors hover:bg-teal-400/20 disabled:opacity-50"
        >
          <span>{generating ? "🤖 Redactando…" : "🤖 Redactar recordatorio de recuperación"}</span>
        </button>
      )}

      {content ? (
        <div className="mt-3 space-y-2">
          <textarea
            rows={6}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-ocean-500 focus:outline-none"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              value={canal}
              onChange={(e) => setCanal(e.target.value as "email" | "whatsapp")}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-ocean-500 focus:outline-none"
            >
              <option value="email">✉️ Enviar por email</option>
              <option value="whatsapp">💬 Enviar por WhatsApp</option>
            </select>
            <select
              value={idioma}
              onChange={(e) => setIdioma(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-ocean-500 focus:outline-none"
            >
              {LANGS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void saveDraft()}
              disabled={saving}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {saving ? "Guardando…" : "Guardar borrador"}
            </button>
            <button
              type="button"
              onClick={() => void sendDraft()}
              disabled={!canWrite || sending}
              className="rounded-lg bg-navy-900 px-3 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
            >
              {sending ? "Enviando…" : "✓ Aprobar y enviar"}
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-xs text-slate-400">
          Pulsa el botón para que el agente redacte la respuesta a este lead.
        </p>
      )}

      {drafts.length > 0 && (
        <div className="mt-3 border-t border-slate-100 pt-2">
          <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Borradores previos
          </h4>
          <ul className="mt-1 space-y-1">
            {drafts.slice(0, 5).map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => {
                    setDraftId(d.id);
                    setContent(d.contenido);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-[11px] text-slate-600 hover:bg-slate-100"
                >
                  <span className="font-semibold text-slate-700">
                    {new Date(d.created_at).toLocaleString("es-ES")} · {d.canal} · {d.estado}
                  </span>
                  <span className="mt-0.5 block truncate">{d.contenido}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
