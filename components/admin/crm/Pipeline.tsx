"use client";

import { useMemo, useState } from "react";
import { formatMoney, statusDot } from "@/lib/crm";
import type { Lead } from "@/lib/crm-types";

const COLUMNS = [
  { id: "Nuevo", label: "Nuevo", hint: "Sin contactar" },
  { id: "Contactado", label: "Contactado", hint: "Primer contacto hecho" },
  { id: "Presupuesto", label: "Presupuesto", hint: "Oferta enviada" },
  { id: "Reserva confirmada", label: "Reserva confirmada", hint: "Dinero comprometido" },
  { id: "Cerrado", label: "Cerrado", hint: "Cobrado / completado" },
  { id: "Perdido", label: "Perdido", hint: "Con motivo registrado" },
];

export default function Pipeline({
  leads,
  canWrite,
  onOpen,
  onStatusChange,
}: {
  leads: Lead[];
  canWrite: boolean;
  onOpen: (lead: Lead) => void;
  onStatusChange: (lead: Lead, estado: string) => void;
}) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const map: Record<string, Lead[]> = {};
    for (const col of COLUMNS) map[col.id] = [];
    for (const lead of leads) {
      const key = COLUMNS.some((c) => c.id === lead.estado) ? lead.estado : "Nuevo";
      map[key].push(lead);
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => {
        const s = (Number(b.score) || 0) - (Number(a.score) || 0);
        if (s !== 0) return s;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    }
    return map;
  }, [leads]);

  function drop(estado: string) {
    const lead = leads.find((l) => l.id === dragging);
    setDragging(null);
    setOver(null);
    if (!lead || lead.estado === estado) return;
    if (!canWrite) return;
    onStatusChange(lead, estado);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-navy-900">Pipeline comercial</h2>
          <p className="text-xs text-slate-500">
            Arrastra una tarjeta para mover el lead. El importe de cada columna es la previsión viva.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-[11px] text-slate-500">
          <span className="rounded-full border border-slate-200 bg-white px-2 py-1">
            Total pipeline:{" "}
            <strong className="text-navy-900">
              {formatMoney(
                leads
                  .filter((l) => !["Cerrado", "Perdido"].includes(l.estado))
                  .reduce((s, l) => s + (Number(l.valor) || 0), 0)
              )}
            </strong>
          </span>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-emerald-700">
            Ganado:{" "}
            <strong>
              {formatMoney(
                leads
                  .filter((l) => l.estado === "Cerrado")
                  .reduce((s, l) => s + (Number(l.valor) || 0), 0)
              )}
            </strong>
          </span>
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-3">
        {COLUMNS.map((col) => {
          const items = grouped[col.id] ?? [];
          const total = items.reduce((s, l) => s + (Number(l.valor) || 0), 0);
          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                if (canWrite) setOver(col.id);
              }}
              onDragLeave={() => setOver((v) => (v === col.id ? null : v))}
              onDrop={(e) => {
                e.preventDefault();
                drop(col.id);
              }}
              className={`flex w-72 shrink-0 flex-col rounded-2xl border bg-slate-50/80 p-2.5 transition-colors ${
                over === col.id ? "border-ocean-400 bg-ocean-50" : "border-slate-200"
              }`}
            >
              <div className="mb-2 flex items-start justify-between gap-2 px-1">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${statusDot(col.id)}`} />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      {col.label}
                    </h3>
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-400">{col.hint}</p>
                </div>
                <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                  {items.length}
                </span>
              </div>
              <div className="mb-2 rounded-lg bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-600">
                {formatMoney(total)}
              </div>

              <div className="flex-1 space-y-2">
                {items.length === 0 && (
                  <p className="rounded-lg border border-dashed border-slate-200 px-2 py-6 text-center text-[11px] text-slate-400">
                    Arrastra aquí
                  </p>
                )}
                {items.map((lead) => {
                  const stale =
                    lead.estado === "Nuevo" &&
                    Date.now() - new Date(lead.created_at).getTime() > 3600 * 1000;
                  return (
                    <article
                      key={lead.id}
                      draggable={canWrite}
                      onDragStart={() => setDragging(lead.id)}
                      onDragEnd={() => {
                        setDragging(null);
                        setOver(null);
                      }}
                      onClick={() => onOpen(lead)}
                      className={`cursor-pointer rounded-xl border bg-white p-2.5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${
                        dragging === lead.id ? "opacity-50" : ""
                      } ${stale ? "border-rose-200" : "border-slate-200"}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 truncate text-xs font-bold text-navy-900">
                          {lead.nombre || "Sin nombre"}
                        </p>
                        <span
                          className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${
                            (Number(lead.score) || 0) >= 60
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : (Number(lead.score) || 0) >= 30
                                ? "border-amber-200 bg-amber-50 text-amber-700"
                                : "border-slate-200 bg-slate-50 text-slate-500"
                          }`}
                        >
                          {Number(lead.score) || 0}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[10px] text-slate-500">
                        {lead.ruta_interes || "Ruta por definir"}
                        {lead.personas ? ` · ${lead.personas} pax` : ""}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        {lead.valor ? (
                          <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700">
                            {formatMoney(lead.valor)}
                          </span>
                        ) : null}
                        {(lead.tags ?? []).slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600"
                          >
                            {tag}
                          </span>
                        ))}
                        {stale && (
                          <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600">
                            SLA
                          </span>
                        )}
                      </div>
                      {lead.next_action && (
                        <p className="mt-1.5 truncate border-t border-slate-100 pt-1.5 text-[10px] text-slate-400">
                          → {lead.next_action}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
