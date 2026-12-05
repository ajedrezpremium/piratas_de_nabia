"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatDate, formatMoney } from "@/lib/crm";
import type { Company, Lead, Quote, QuoteItem } from "@/lib/crm-types";

interface Props {
  companyId: string | null;
  companies: Company[];
  leads: Lead[];
  canWrite: boolean;
  seedLead: Lead | null;
  onSeedConsumed: () => void;
  onToast: (message: string, tone?: "ok" | "error") => void;
}

const EMPTY_ITEM: QuoteItem = { descripcion: "", cantidad: 1, precio_unitario: 0, orden: 0 };

function quoteTotals(items: QuoteItem[], ivaPct: number) {
  const subtotal = items.reduce(
    (s, i) => s + (Number(i.cantidad) || 0) * (Number(i.precio_unitario) || 0),
    0
  );
  const iva = (subtotal * (Number(ivaPct) || 0)) / 100;
  return { subtotal, iva, total: subtotal + iva };
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export default function QuotesPanel({
  companyId,
  companies,
  leads,
  canWrite,
  seedLead,
  onSeedConsumed,
  onToast,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [itemsByQuote, setItemsByQuote] = useState<Record<string, QuoteItem[]>>({});
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [aiLeadId, setAiLeadId] = useState("");
  const [aiBusy, setAiBusy] = useState(false);

  const [form, setForm] = useState({
    id: "",
    company_id: "",
    lead_id: "",
    cliente_nombre: "",
    cliente_email: "",
    cliente_telefono: "",
    concepto: "",
    notas: "",
    validez_dias: "15",
    iva_pct: "21",
    estado: "borrador",
  });
  const [items, setItems] = useState<QuoteItem[]>([{ ...EMPTY_ITEM }]);

  const activeCompanyId =
    form.company_id || seedLead?.company_id || companyId || companies[0]?.id || "";

  const load = useCallback(async () => {
    setLoading(true);
    const { data: qs } = await supabase
      .from("crm_quotes")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    const list = (qs as Quote[]) ?? [];
    setQuotes(list);
    if (list.length > 0) {
      const { data: its } = await supabase
        .from("crm_quote_items")
        .select("*")
        .in(
          "quote_id",
          list.map((q) => q.id)
        )
        .order("orden");
      const map: Record<string, QuoteItem[]> = {};
      for (const it of (its as QuoteItem[]) ?? []) {
        if (!it.quote_id) continue;
        (map[it.quote_id] ??= []).push(it);
      }
      setItemsByQuote(map);
    } else {
      setItemsByQuote({});
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void load();
  }, [load]);

  const startFromLead = useCallback(
    (lead: Lead) => {
      const price =
        lead.personas && lead.valor ? Number(lead.valor) / Math.max(1, lead.personas) : 0;
      setForm({
        id: "",
        company_id: lead.company_id || "",
        lead_id: lead.id,
        cliente_nombre: lead.nombre || "",
        cliente_email: lead.email || "",
        cliente_telefono: lead.telefono || "",
        concepto: `${lead.ruta_interes || "Ruta"} · ${lead.personas || 1} personas`,
        notas: lead.fecha_deseada ? `Fecha prevista: ${formatDate(lead.fecha_deseada)}` : "",
        validez_dias: "15",
        iva_pct: "21",
        estado: "borrador",
      });
      setItems([
        {
          descripcion: `${lead.ruta_interes || "Ruta turística"} · ${lead.personas || 1} pax`,
          cantidad: lead.personas || 1,
          precio_unitario: Number(price.toFixed(2)),
          orden: 0,
        },
      ]);
      setOpen(true);
    },
    []
  );

  useEffect(() => {
    if (seedLead) {
      startFromLead(seedLead);
      onSeedConsumed();
    }
  }, [seedLead, startFromLead, onSeedConsumed]);

  function startBlank() {
    setForm({
      id: "",
      company_id: companyId || companies[0]?.id || "",
      lead_id: "",
      cliente_nombre: "",
      cliente_email: "",
      cliente_telefono: "",
      concepto: "",
      notas: "",
      validez_dias: "15",
      iva_pct: "21",
      estado: "borrador",
    });
    setItems([{ ...EMPTY_ITEM }]);
    setOpen(true);
  }

  async function generateAiQuote() {
    const leadId = aiLeadId || leads[0]?.id;
    if (!leadId) {
      onToast("Necesitas al menos un lead para generar la propuesta.", "error");
      return;
    }
    setAiBusy(true);
    try {
      const res = await fetch("/api/crm/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Error al generar la propuesta");
      onToast(`Propuesta IA creada: ${json.quote?.numero ?? ""}`);
      await load();
    } catch (e) {
      onToast(
        `Error generando la propuesta: ${e instanceof Error ? e.message : "error"}`,
        "error"
      );
    } finally {
      setAiBusy(false);
    }
  }

  function editQuote(q: Quote) {
    setForm({
      id: q.id,
      company_id: q.company_id || "",
      lead_id: q.lead_id || "",
      cliente_nombre: q.cliente_nombre,
      cliente_email: q.cliente_email || "",
      cliente_telefono: q.cliente_telefono || "",
      concepto: q.concepto || "",
      notas: q.notas || "",
      validez_dias: String(q.validez_dias ?? 15),
      iva_pct: String(q.iva_pct ?? 21),
      estado: q.estado,
    });
    const its = itemsByQuote[q.id] ?? [];
    setItems(its.length > 0 ? its : [{ ...EMPTY_ITEM }]);
    setOpen(true);
  }

  async function save() {
    if (!canWrite) {
      onToast("Tu perfil es de solo lectura.", "error");
      return;
    }
    if (!form.cliente_nombre.trim()) {
      onToast("El nombre del cliente es obligatorio.", "error");
      return;
    }
    if (!activeCompanyId) {
      onToast("Selecciona una empresa.", "error");
      return;
    }
    const cleanItems = items
      .filter((i) => i.descripcion.trim())
      .map((i, index) => ({
        descripcion: i.descripcion.trim(),
        cantidad: Number(i.cantidad) || 1,
        precio_unitario: Number(i.precio_unitario) || 0,
        orden: index,
      }));
    if (cleanItems.length === 0) {
      onToast("Añade al menos una línea al presupuesto.", "error");
      return;
    }
    const totals = quoteTotals(cleanItems, Number(form.iva_pct));

    setSaving(true);
    try {
      let quoteId = form.id;
      let numero = "";

      if (form.id) {
        const { data: current } = await supabase
          .from("crm_quotes")
          .select("numero")
          .eq("id", form.id)
          .maybeSingle();
        numero = current?.numero ?? "";
        const { error } = await supabase
          .from("crm_quotes")
          .update({
            company_id: activeCompanyId,
            lead_id: form.lead_id || null,
            cliente_nombre: form.cliente_nombre.trim(),
            cliente_email: form.cliente_email.trim() || null,
            cliente_telefono: form.cliente_telefono.trim() || null,
            concepto: form.concepto || null,
            notas: form.notas || null,
            validez_dias: Number(form.validez_dias) || 15,
            iva_pct: Number(form.iva_pct) || 21,
            estado: form.estado,
            total: totals.total,
          })
          .eq("id", form.id);
        if (error) throw error;
        await supabase.from("crm_quote_items").delete().eq("quote_id", form.id);
      } else {
        const { data: nextNumber, error: numErr } = await supabase.rpc("next_quote_number", {
          p_company: activeCompanyId,
        });
        if (numErr) throw numErr;
        numero = String(nextNumber ?? "");
        const { data: created, error } = await supabase
          .from("crm_quotes")
          .insert({
            company_id: activeCompanyId,
            lead_id: form.lead_id || null,
            numero,
            cliente_nombre: form.cliente_nombre.trim(),
            cliente_email: form.cliente_email.trim() || null,
            cliente_telefono: form.cliente_telefono.trim() || null,
            concepto: form.concepto || null,
            notas: form.notas || null,
            validez_dias: Number(form.validez_dias) || 15,
            iva_pct: Number(form.iva_pct) || 21,
            estado: form.estado,
            total: totals.total,
          })
          .select("id")
          .single();
        if (error) throw error;
        quoteId = created?.id ?? "";
      }

      const { error: itemsErr } = await supabase.from("crm_quote_items").insert(
        cleanItems.map((i) => ({ ...i, quote_id: quoteId }))
      );
      if (itemsErr) throw itemsErr;

      onToast(`Presupuesto ${numero} guardado.`);
      setOpen(false);
      await load();
    } catch (e) {
      onToast(
        `No se pudo guardar el presupuesto: ${e instanceof Error ? e.message : "error"}`,
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function setEstado(q: Quote, estado: Quote["estado"]) {
    const { error } = await supabase
      .from("crm_quotes")
      .update({ estado })
      .eq("id", q.id);
    if (error) {
      onToast(`No se pudo actualizar: ${error.message}`, "error");
      return;
    }
    setQuotes((prev) => prev.map((x) => (x.id === q.id ? { ...x, estado } : x)));
  }

  async function removeQuote(q: Quote) {
    if (!canWrite) return;
    if (!window.confirm(`¿Eliminar el presupuesto ${q.numero}?`)) return;
    await supabase.from("crm_quote_items").delete().eq("quote_id", q.id);
    const { error } = await supabase.from("crm_quotes").delete().eq("id", q.id);
    if (error) {
      onToast(`No se pudo eliminar: ${error.message}`, "error");
      return;
    }
    onToast("Presupuesto eliminado.");
    await load();
  }

  function printQuote(q: Quote) {
    const its = itemsByQuote[q.id] ?? [];
    const company = companies.find((c) => c.id === q.company_id)?.name ?? "Piratas de Nabia";
    const totals = quoteTotals(its, q.iva_pct);
    const rows = its
      .map(
        (i) => `<tr>
          <td>${escapeHtml(i.descripcion)}</td>
          <td class="num">${i.cantidad}</td>
          <td class="num">${formatMoney(i.precio_unitario)}</td>
          <td class="num">${formatMoney((Number(i.cantidad) || 0) * (Number(i.precio_unitario) || 0))}</td>
        </tr>`
      )
      .join("");

    const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Presupuesto ${escapeHtml(q.numero)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color:#0f172a; margin:0; padding:0; background:#f1f5f9; }
  .page { width: 210mm; min-height: 297mm; margin: 0 auto; background:#fff; padding: 18mm 16mm; }
  header { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:3px solid #0a1628; padding-bottom:14px; }
  .brand h1 { margin:0; font-size:24px; letter-spacing:1px; color:#0a1628; }
  .brand p { margin:2px 0 0; font-size:11px; color:#64748b; letter-spacing:2px; text-transform:uppercase; }
  .meta { text-align:right; font-size:12px; color:#475569; }
  .meta strong { color:#0a1628; font-size:15px; }
  h2 { font-size:13px; text-transform:uppercase; letter-spacing:1.5px; color:#64748b; margin:26px 0 8px; }
  .client { display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:13px; }
  .client div { background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px; }
  .client span { display:block; font-size:10px; text-transform:uppercase; letter-spacing:1px; color:#94a3b8; margin-bottom:3px; }
  table { width:100%; border-collapse:collapse; font-size:12px; }
  th { background:#0a1628; color:#fff; text-align:left; padding:8px 10px; font-size:10px; text-transform:uppercase; letter-spacing:1px; }
  td { padding:9px 10px; border-bottom:1px solid #e2e8f0; vertical-align:top; }
  .num { text-align:right; white-space:nowrap; }
  .totals { margin-top:16px; margin-left:auto; width:60%; font-size:13px; }
  .totals div { display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #e2e8f0; }
  .totals .grand { border-bottom:none; border-top:2px solid #0a1628; margin-top:4px; padding-top:8px; font-size:16px; font-weight:700; color:#0a1628; }
  .notes { margin-top:22px; font-size:12px; color:#475569; background:#f8fafc; border-left:3px solid #f0b429; padding:10px 12px; }
  footer { margin-top:28px; border-top:1px solid #e2e8f0; padding-top:10px; font-size:10px; color:#94a3b8; display:flex; justify-content:space-between; }
  @page { size: A4; margin: 0; }
</style></head>
<body><div class="page">
  <header>
    <div class="brand">
      <h1>PIRATAS DE NABIA</h1>
      <p>${escapeHtml(company)} · Rías Baixas</p>
    </div>
    <div class="meta">
      <div>PRESUPUESTO</div>
      <strong>${escapeHtml(q.numero)}</strong>
      <div>${formatDate(q.created_at)}</div>
      <div>Validez: ${q.validez_dias} días</div>
    </div>
  </header>

  <h2>Cliente</h2>
  <div class="client">
    <div><span>Nombre</span>${escapeHtml(q.cliente_nombre)}</div>
    <div><span>Contacto</span>${escapeHtml(q.cliente_email || q.cliente_telefono || "—")}</div>
  </div>

  <h2>Detalle</h2>
  <table>
    <thead><tr><th>Concepto</th><th class="num">Cant.</th><th class="num">Precio</th><th class="num">Importe</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>

  <div class="totals">
    <div><span>Subtotal</span><strong>${formatMoney(totals.subtotal)}</strong></div>
    <div><span>IVA ${q.iva_pct}%</span><strong>${formatMoney(totals.iva)}</strong></div>
    <div class="grand"><span>Total</span><span>${formatMoney(totals.total)}</span></div>
  </div>

  ${q.notas ? `<div class="notes"><strong>Notas:</strong> ${escapeHtml(q.notas)}</div>` : ""}

  <footer>
    <span>Piratas de Nabia · www.piratasdenabia.com</span>
    <span>Presupuesto generado con Chess AI Agency</span>
  </footer>
</div>
<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 300); };</script>
</body></html>`;

    const win = window.open("", "_blank", "noopener,noreferrer");
    if (!win) {
      onToast("Permite las ventanas emergentes para imprimir el PDF.", "error");
      return;
    }
    win.document.write(html);
    win.document.close();
  }

  function sendQuote(q: Quote) {
    if (!q.cliente_email) {
      onToast("El presupuesto no tiene email de cliente.", "error");
      return;
    }
    const subject = `Presupuesto ${q.numero} · Piratas de Nabia`;
    const body = `Hola ${q.cliente_nombre},\n\nTe envío el presupuesto ${q.numero} por importe de ${formatMoney(
      q.total
    )} (IVA incluido), válido ${q.validez_dias} días.\n\nQuedo a tu disposición para cualquier ajuste.\n\nUn saludo,\nEquipo de Piratas de Nabia`;
    window.location.href = `mailto:${q.cliente_email}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;
    void setEstado(q, "enviado");
  }

  const totalBoard = quotes.reduce((s, q) => s + (Number(q.total) || 0), 0);
  const accepted = quotes
    .filter((q) => q.estado === "aceptado")
    .reduce((s, q) => s + (Number(q.total) || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-navy-900">Presupuestos</h2>
          <p className="text-xs text-slate-500">
            Genera el PDF en un clic, envíalo y controla qué se acepta.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600">
            Emitido: <strong className="text-navy-900">{formatMoney(totalBoard)}</strong>
          </span>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-700">
            Aceptado: <strong>{formatMoney(accepted)}</strong>
          </span>
          <button
            type="button"
            onClick={startBlank}
            disabled={!canWrite}
            className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
          >
            + Nuevo presupuesto
          </button>
        </div>
      </div>

        <div className="rounded-2xl border border-gold-400/60 bg-gradient-to-br from-gold-400/10 to-transparent p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-navy-900">Propuesta IA · presupuesto y itinerario</h3>
              <p className="text-xs text-slate-500">
                Genera una propuesta comercial completa (itinerario + servicios) para un lead en un clic.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={aiLeadId}
                onChange={(e) => setAiLeadId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-ocean-500 focus:outline-none"
              >
                <option value="">Selecciona lead…</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nombre || "Sin nombre"} · {l.ruta_interes || "ruta"}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void generateAiQuote()}
                disabled={aiBusy || !aiLeadId}
                className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
              >
                {aiBusy ? "🤖 Generando…" : "🤖 Generar propuesta IA"}
              </button>
            </div>
          </div>
        </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-400">
              <th className="py-2 pl-4 pr-3 font-semibold">Número</th>
              <th className="py-2 pr-3 font-semibold">Cliente</th>
              <th className="py-2 pr-3 font-semibold">Concepto</th>
              <th className="py-2 pr-3 font-semibold">Fecha</th>
              <th className="py-2 pr-3 font-semibold">Total</th>
              <th className="py-2 pr-3 font-semibold">Estado</th>
              <th className="py-2 pr-4 font-semibold">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {quotes.map((q) => (
              <tr key={q.id} className="text-slate-700">
                <td className="py-3 pl-4 pr-3 font-semibold text-navy-900">{q.numero}</td>
                <td className="py-3 pr-3">
                  <p className="text-xs font-semibold">{q.cliente_nombre}</p>
                  <p className="text-[11px] text-slate-400">{q.cliente_email || q.cliente_telefono || "—"}</p>
                </td>
                <td className="py-3 pr-3 text-xs">{q.concepto || "—"}</td>
                <td className="py-3 pr-3 text-xs">{formatDate(q.created_at)}</td>
                <td className="py-3 pr-3 text-xs font-semibold text-teal-700">{formatMoney(q.total)}</td>
                <td className="py-3 pr-3">
                  <select
                    value={q.estado}
                    onChange={(e) => void setEstado(q, e.target.value as Quote["estado"])}
                    disabled={!canWrite}
                    className={`rounded-full border px-2 py-1 text-[10px] font-semibold ${
                      q.estado === "aceptado"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : q.estado === "rechazado"
                          ? "border-rose-200 bg-rose-50 text-rose-700"
                          : q.estado === "enviado"
                            ? "border-sky-200 bg-sky-50 text-sky-700"
                            : "border-slate-200 bg-slate-50 text-slate-600"
                    }`}
                  >
                    <option value="borrador">borrador</option>
                    <option value="enviado">enviado</option>
                    <option value="aceptado">aceptado</option>
                    <option value="rechazado">rechazado</option>
                  </select>
                </td>
                <td className="py-3 pr-4">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => printQuote(q)}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:border-navy-900 hover:text-navy-900"
                    >
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => sendQuote(q)}
                      disabled={!canWrite}
                      className="rounded-lg border border-ocean-200 bg-ocean-50 px-2 py-1 text-[10px] font-semibold text-ocean-700 hover:bg-ocean-100 disabled:opacity-50"
                    >
                      Enviar
                    </button>
                    <button
                      type="button"
                      onClick={() => editQuote(q)}
                      disabled={!canWrite}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeQuote(q)}
                      disabled={!canWrite}
                      className="rounded-lg border border-rose-200 px-2 py-1 text-[10px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                    >
                      ×
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {quotes.length === 0 && !loading && (
              <tr>
                <td colSpan={7} className="py-10 text-center text-sm text-slate-400">
                  Aún no hay presupuestos. Crea el primero o hazlo desde la ficha de un lead.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy-900/50 p-4 backdrop-blur-sm">
          <div className="my-6 w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-bold text-navy-900">
                {form.id ? "Editar presupuesto" : "Nuevo presupuesto"}
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-sm text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="max-h-[70vh] space-y-4 overflow-y-auto px-5 py-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-500">
                  Empresa
                  <select
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    value={form.company_id}
                    onChange={(e) => setForm({ ...form, company_id: e.target.value })}
                    disabled={!!form.id}
                  >
                    <option value="">Selecciona…</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-500">
                  Lead asociado
                  <select
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    value={form.lead_id}
                    onChange={(e) => {
                      const lead = leads.find((l) => l.id === e.target.value);
                      setForm({
                        ...form,
                        lead_id: e.target.value,
                        cliente_nombre: lead?.nombre || form.cliente_nombre,
                        cliente_email: lead?.email || form.cliente_email,
                        cliente_telefono: lead?.telefono || form.cliente_telefono,
                      });
                    }}
                  >
                    <option value="">Sin lead</option>
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>{l.nombre || "Sin nombre"}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-500">
                  Cliente *
                  <input
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    value={form.cliente_nombre}
                    onChange={(e) => setForm({ ...form, cliente_nombre: e.target.value })}
                  />
                </label>
                <label className="text-xs font-semibold text-slate-500">
                  Email
                  <input
                    type="email"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    value={form.cliente_email}
                    onChange={(e) => setForm({ ...form, cliente_email: e.target.value })}
                  />
                </label>
                <label className="text-xs font-semibold text-slate-500">
                  Teléfono
                  <input
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    value={form.cliente_telefono}
                    onChange={(e) => setForm({ ...form, cliente_telefono: e.target.value })}
                  />
                </label>
                <label className="text-xs font-semibold text-slate-500">
                  Concepto
                  <input
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    value={form.concepto}
                    onChange={(e) => setForm({ ...form, concepto: e.target.value })}
                    placeholder="Ruta, grupo, fecha…"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-500">
                  Validez (días)
                  <input
                    type="number"
                    min="1"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    value={form.validez_dias}
                    onChange={(e) => setForm({ ...form, validez_dias: e.target.value })}
                  />
                </label>
                <label className="text-xs font-semibold text-slate-500">
                  IVA (%)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    value={form.iva_pct}
                    onChange={(e) => setForm({ ...form, iva_pct: e.target.value })}
                  />
                </label>
                <label className="text-xs font-semibold text-slate-500 sm:col-span-2">
                  Notas para el cliente
                  <textarea
                    rows={2}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    value={form.notas}
                    onChange={(e) => setForm({ ...form, notas: e.target.value })}
                  />
                </label>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Líneas
                  </h4>
                  <button
                    type="button"
                    onClick={() => setItems([...items, { ...EMPTY_ITEM, orden: items.length }])}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    + Añadir línea
                  </button>
                </div>
                <div className="space-y-2">
                  {items.map((item, index) => (
                    <div key={index} className="grid gap-2 sm:grid-cols-[1fr_80px_110px_auto]">
                      <input
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                        placeholder="Descripción"
                        value={item.descripcion}
                        onChange={(e) => {
                          const next = [...items];
                          next[index] = { ...next[index], descripcion: e.target.value };
                          setItems(next);
                        }}
                      />
                      <input
                        type="number"
                        min="1"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                        value={item.cantidad}
                        onChange={(e) => {
                          const next = [...items];
                          next[index] = { ...next[index], cantidad: Number(e.target.value) };
                          setItems(next);
                        }}
                      />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                        value={item.precio_unitario}
                        onChange={(e) => {
                          const next = [...items];
                          next[index] = { ...next[index], precio_unitario: Number(e.target.value) };
                          setItems(next);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setItems(items.filter((_, i) => i !== index))}
                        className="rounded-lg border border-rose-200 px-2 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>

                <div className="mt-3 ml-auto w-full max-w-xs space-y-1 text-sm">
                  <div className="flex justify-between text-slate-500">
                    <span>Subtotal</span>
                    <span>{formatMoney(quoteTotals(items, Number(form.iva_pct)).subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>IVA {form.iva_pct || 0}%</span>
                    <span>{formatMoney(quoteTotals(items, Number(form.iva_pct)).iva)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-1 text-base font-bold text-navy-900">
                    <span>Total</span>
                    <span>{formatMoney(quoteTotals(items, Number(form.iva_pct)).total)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-4">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void save()}
                disabled={saving}
                className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
              >
                {saving ? "Guardando…" : "Guardar presupuesto"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
