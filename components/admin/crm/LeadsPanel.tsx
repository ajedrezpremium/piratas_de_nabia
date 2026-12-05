"use client";

import { useMemo, useState } from "react";
import {
  ESTADOS,
  RUTAS,
  ORIGENES,
  formatDate,
  formatMoney,
  normalize,
  statusDot,
  statusTone,
  toCsv,
  downloadFile,
} from "@/lib/crm";
import type { Company, Lead } from "@/lib/crm-types";

interface Props {
  leads: Lead[];
  companies: Company[];
  companyFilter: string;
  query: string;
  canWrite: boolean;
  currentUserId: string | null;
  compact: boolean;
  onQueryChange: (value: string) => void;
  onOpen: (lead: Lead) => void;
  onStatusChange: (lead: Lead, estado: string) => void;
  onToast: (message: string, tone?: "ok" | "error") => void;
}

export default function LeadsPanel({
  leads,
  companies,
  companyFilter,
  query,
  canWrite,
  currentUserId,
  compact,
  onQueryChange,
  onOpen,
  onStatusChange,
  onToast,
}: Props) {
  const [estado, setEstado] = useState("all");
  const [ruta, setRuta] = useState("all");
  const [origen, setOrigen] = useState("all");
  const [mine, setMine] = useState(false);
  const [staleOnly, setStaleOnly] = useState(false);
  const [sort, setSort] = useState<"recent" | "score" | "value">("recent");

  const duplicates = useMemo(() => {
    const emailCount = new Map<string, number>();
    const phoneCount = new Map<string, number>();
    for (const l of leads) {
      const e = normalize(l.email);
      const p = (l.telefono ?? "").replace(/[^\d]/g, "");
      if (e) emailCount.set(e, (emailCount.get(e) ?? 0) + 1);
      if (p.length >= 6) phoneCount.set(p, (phoneCount.get(p) ?? 0) + 1);
    }
    const set = new Set<string>();
    for (const l of leads) {
      const e = normalize(l.email);
      const p = (l.telefono ?? "").replace(/[^\d]/g, "");
      if (e && (emailCount.get(e) ?? 0) > 1) set.add(l.id);
      if (p.length >= 6 && (phoneCount.get(p) ?? 0) > 1) set.add(l.id);
    }
    return set;
  }, [leads]);

  const filtered = useMemo(() => {
    const q = normalize(query);
    const rows = leads.filter((l) => {
      if (companyFilter !== "all" && l.company_id !== companyFilter) return false;
      if (estado !== "all" && l.estado !== estado) return false;
      if (ruta !== "all" && l.ruta_interes !== ruta) return false;
      if (origen !== "all" && l.origen !== origen) return false;
      if (mine && l.assigned_to !== currentUserId) return false;
      if (staleOnly) {
        const hours = (Date.now() - new Date(l.created_at).getTime()) / 3600000;
        if (!(l.estado === "Nuevo" && hours >= 1)) return false;
      }
      if (!q) return true;
      const haystack = normalize(
        [l.nombre, l.email, l.telefono, l.ruta_interes, l.mensaje, (l.tags ?? []).join(" ")]
          .filter(Boolean)
          .join(" ")
      );
      return haystack.includes(q);
    });

    return rows.sort((a, b) => {
      if (sort === "score") return (Number(b.score) || 0) - (Number(a.score) || 0);
      if (sort === "value") return (Number(b.valor) || 0) - (Number(a.valor) || 0);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [leads, companyFilter, estado, ruta, origen, mine, staleOnly, currentUserId, query, sort]);

  function companyName(id: string | null) {
    return companies.find((c) => c.id === id)?.name ?? "—";
  }

  function exportCsv() {
    const csv = toCsv(
      filtered.map((l) => ({
        nombre: l.nombre,
        email: l.email,
        telefono: l.telefono,
        ruta: l.ruta_interes,
        fecha: l.fecha_deseada,
        personas: l.personas,
        estado: l.estado,
        valor: l.valor,
        origen: l.origen,
        score: l.score,
        etiquetas: (l.tags ?? []).join(", "),
        motivo_perdida: l.lost_reason,
        proxima_accion: l.next_action,
        empresa: companyName(l.company_id),
        creado: l.created_at,
      })),
      [
        { key: "nombre", label: "Nombre" },
        { key: "email", label: "Email" },
        { key: "telefono", label: "Teléfono" },
        { key: "ruta", label: "Ruta" },
        { key: "fecha", label: "Fecha deseada" },
        { key: "personas", label: "Personas" },
        { key: "estado", label: "Estado" },
        { key: "valor", label: "Valor (€)" },
        { key: "origen", label: "Origen" },
        { key: "score", label: "Prioridad" },
        { key: "etiquetas", label: "Etiquetas" },
        { key: "motivo_perdida", label: "Motivo de pérdida" },
        { key: "proxima_accion", label: "Próxima acción" },
        { key: "empresa", label: "Empresa" },
        { key: "creado", label: "Creado" },
      ]
    );
    downloadFile(`leads-piratas-${new Date().toISOString().slice(0, 10)}.csv`, csv);
    onToast(`${filtered.length} leads exportados a CSV.`);
  }

  const rowPad = compact ? "py-1.5" : "py-3";
  const activeFilters =
    (estado !== "all" ? 1 : 0) +
    (ruta !== "all" ? 1 : 0) +
    (origen !== "all" ? 1 : 0) +
    (mine ? 1 : 0) +
    (staleOnly ? 1 : 0) +
    (query ? 1 : 0);

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              🔎
            </span>
            <input
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Buscar por nombre, email, teléfono, ruta, etiqueta…"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-ocean-500 focus:outline-none focus:ring-2 focus:ring-ocean-500/20"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setMine((v) => !v);
              }}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                mine
                  ? "border-ocean-300 bg-ocean-50 text-ocean-700"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              Mis leads
            </button>
            <button
              type="button"
              onClick={() => setStaleOnly((v) => !v)}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                staleOnly
                  ? "border-rose-300 bg-rose-50 text-rose-700"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              Sin respuesta +1 h
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              ⬇ Exportar CSV
            </button>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select
            value={estado}
            onChange={(e) => setEstado(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">Todos los estados</option>
            {ESTADOS.map((e) => (
              <option key={e} value={e}>{e}</option>
            ))}
          </select>
          <select
            value={ruta}
            onChange={(e) => setRuta(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">Todas las rutas</option>
            {RUTAS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <select
            value={origen}
            onChange={(e) => setOrigen(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">Todos los orígenes</option>
            {ORIGENES.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="recent">Más recientes</option>
            <option value="score">Mayor prioridad</option>
            <option value="value">Mayor importe</option>
          </select>
          {activeFilters > 0 && (
            <button
              type="button"
              onClick={() => {
                setEstado("all");
                setRuta("all");
                setOrigen("all");
                setMine(false);
                setStaleOnly(false);
                onQueryChange("");
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100"
            >
              Limpiar {activeFilters}
            </button>
          )}
          <span className="ml-auto text-xs text-slate-400">
            {filtered.length} de {leads.length} leads
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-400">
              <th className={`${compact ? "py-1.5" : "py-2"} pl-4 pr-3 font-semibold`}>Lead</th>
              <th className={`${compact ? "py-1.5" : "py-2"} pr-3 font-semibold`}>Contacto</th>
              <th className={`${compact ? "py-1.5" : "py-2"} pr-3 font-semibold`}>Ruta</th>
              <th className={`${compact ? "py-1.5" : "py-2"} pr-3 font-semibold`}>Fecha</th>
              <th className={`${compact ? "py-1.5" : "py-2"} pr-3 font-semibold`}>Pax</th>
              <th className={`${compact ? "py-1.5" : "py-2"} pr-3 font-semibold`}>Valor</th>
              <th className={`${compact ? "py-1.5" : "py-2"} pr-3 font-semibold`}>Prior.</th>
              <th className={`${compact ? "py-1.5" : "py-2"} pr-3 font-semibold`}>Estado</th>
              <th className={`${compact ? "py-1.5" : "py-2"} pr-3 font-semibold`}>Alta</th>
              <th className={`${compact ? "py-1.5" : "py-2"} pr-4 font-semibold`} />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((l) => {
              const stale =
                l.estado === "Nuevo" &&
                Date.now() - new Date(l.created_at).getTime() > 3600 * 1000;
              return (
                <tr
                  key={l.id}
                  className="cursor-pointer text-slate-700 transition-colors hover:bg-ocean-50/40"
                  onClick={() => onOpen(l)}
                >
                  <td className={`${rowPad} pl-4 pr-3`}>
                    <div className="flex items-center gap-2">
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDot(l.estado)}`} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-800">
                          {l.nombre || "Sin nombre"}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1">
                          {duplicates.has(l.id) && (
                            <span className="rounded bg-amber-50 px-1 py-0.5 text-[9px] font-semibold text-amber-700">
                              posible duplicado
                            </span>
                          )}
                          {(l.tags ?? []).slice(0, 2).map((t) => (
                            <span key={t} className="rounded bg-slate-100 px-1 py-0.5 text-[9px] text-slate-500">
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className={`${rowPad} pr-3`}>
                    <p className="text-xs text-slate-600">{l.email || "—"}</p>
                    <p className="text-[11px] text-slate-400">{l.telefono || ""}</p>
                  </td>
                  <td className={`${rowPad} pr-3 text-xs`}>{l.ruta_interes || "—"}</td>
                  <td className={`${rowPad} pr-3 text-xs`}>{formatDate(l.fecha_deseada)}</td>
                  <td className={`${rowPad} pr-3 text-xs`}>{l.personas ?? "—"}</td>
                  <td className={`${rowPad} pr-3 text-xs font-semibold text-teal-700`}>
                    {formatMoney(l.valor)}
                  </td>
                  <td className={`${rowPad} pr-3`}>
                    <span
                      className={`rounded-full border px-1.5 py-0.5 text-[10px] font-bold ${
                        (Number(l.score) || 0) >= 60
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : (Number(l.score) || 0) >= 30
                            ? "border-amber-200 bg-amber-50 text-amber-700"
                            : "border-slate-200 bg-slate-50 text-slate-500"
                      }`}
                    >
                      {Number(l.score) || 0}
                    </span>
                  </td>
                  <td className={`${rowPad} pr-3`} onClick={(e) => e.stopPropagation()}>
                    <select
                      value={l.estado}
                      onChange={(e) => onStatusChange(l, e.target.value)}
                      disabled={!canWrite}
                      className={`rounded-full border px-2 py-1 text-[10px] font-semibold ${statusTone(l.estado)}`}
                    >
                      {ESTADOS.map((e) => (
                        <option key={e} value={e}>{e}</option>
                      ))}
                    </select>
                  </td>
                  <td className={`${rowPad} pr-3 text-[11px] ${stale ? "font-semibold text-rose-600" : "text-slate-400"}`}>
                    {stale ? "⚠ " : ""}
                    {formatDate(l.created_at)}
                  </td>
                  <td className={`${rowPad} pr-4 text-right`}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpen(l);
                      }}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-500 hover:border-navy-900 hover:text-navy-900"
                    >
                      Abrir
                    </button>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={10} className="py-10 text-center text-sm text-slate-400">
                  No hay leads con estos filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
