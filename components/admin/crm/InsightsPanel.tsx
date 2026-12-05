"use client";

import { useMemo, useState } from "react";
import { formatMoney, normalize } from "@/lib/crm";
import AudioReport from "@/components/AudioReport";
import type { Company, Lead, Task } from "@/lib/crm-types";

interface Props {
  leads: Lead[];
  tasks: Task[];
  companies: Company[];
  companyFilter: string;
}

function pct(part: number, total: number) {
  if (!total) return "0 %";
  return `${Math.round((part / total) * 100)} %`;
}

function groupCount<T>(rows: T[], key: (row: T) => string) {
  const map = new Map<string, number>();
  for (const row of rows) {
    const k = key(row) || "Sin definir";
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

export default function InsightsPanel({ leads, tasks, companies, companyFilter }: Props) {
  const [report, setReport] = useState<string | null>(null);
  const [reportBusy, setReportBusy] = useState(false);

  async function generateReport() {
    setReportBusy(true);
    try {
      const res = await fetch("/api/crm/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fecha: new Date().toISOString().slice(0, 10) }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Error al generar el informe");
      setReport(json.report);
    } catch (e) {
      setReport(null);
      window.alert(`Error generando el informe diario: ${e instanceof Error ? e.message : "error"}`);
    } finally {
      setReportBusy(false);
    }
  }

  async function anotarReactivacion(lead: Lead) {
    const res = await fetch("/api/crm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cliente: lead.nombre ?? "Cliente recurrente",
        proyecto: `Reactivación · ${lead.ruta_interes ?? ""}`,
        proxima_accion: "Enviar oferta de repetición",
        valor: lead.valor ?? "",
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Error al crear la tarea");
    window.alert(`Tarea de reactivación anotada para ${lead.nombre ?? "cliente"}.`);
  }

  const scoped = useMemo(
    () => (companyFilter === "all" ? leads : leads.filter((l) => l.company_id === companyFilter)),
    [leads, companyFilter]
  );
  const scopedTasks = useMemo(
    () => (companyFilter === "all" ? tasks : tasks.filter((t) => t.company_id === companyFilter)),
    [tasks, companyFilter]
  );

  const data = useMemo(() => {
    const total = scoped.length;
    const won = scoped.filter((l) => l.estado === "Cerrado");
    const lost = scoped.filter((l) => l.estado === "Perdido");
    const open = scoped.filter((l) => !["Cerrado", "Perdido"].includes(l.estado));
    const pipeline = open.reduce((s, l) => s + (Number(l.valor) || 0), 0);
    const wonValue = won.reduce((s, l) => s + (Number(l.valor) || 0), 0);
    const lostValue = lost.reduce((s, l) => s + (Number(l.valor) || 0), 0);
    const ticket = won.length ? wonValue / won.length : 0;

    const responded = scoped.filter((l) => l.first_response_at);
    const avgResponse =
      responded.length > 0
        ? responded.reduce((s, l) => {
            const diff =
              new Date(l.first_response_at as string).getTime() -
              new Date(l.created_at).getTime();
            return s + diff / 3600000;
          }, 0) / responded.length
        : null;

    const byOrigin = groupCount(scoped, (l) => l.origen || "manual");
    const byRoute = groupCount(scoped, (l) => l.ruta_interes || "Sin definir");
    const byState = groupCount(scoped, (l) => l.estado);
    const lostReasons = groupCount(lost, (l) => l.lost_reason || "Sin motivo");
    const byTag = groupCount(
      scoped.flatMap((l) => (l.tags ?? []).map((t) => ({ t }))),
      (x) => x.t
    );

    const now = new Date();
    const months: { label: string; leads: number; won: number; value: number }[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleDateString("es-ES", { month: "short" });
      const inMonth = scoped.filter((l) => {
        const c = new Date(l.created_at);
        return c.getFullYear() === d.getFullYear() && c.getMonth() === d.getMonth();
      });
      months.push({
        label,
        leads: inMonth.length,
        won: inMonth.filter((l) => l.estado === "Cerrado").length,
        value: inMonth
          .filter((l) => l.estado === "Cerrado")
          .reduce((s, l) => s + (Number(l.valor) || 0), 0),
      });
    }

    const groups = scoped.filter(
      (l) =>
        (l.personas ?? 0) >= 10 ||
        (l.tags ?? []).some((t) => normalize(t).includes("grupo")) ||
        normalize(l.ruta_interes).includes("grupo")
    );

    return {
      total,
      won: won.length,
      lost: lost.length,
      open: open.length,
      pipeline,
      wonValue,
      lostValue,
      ticket,
      avgResponse,
      conversion: total ? (won.length / total) * 100 : 0,
      byOrigin,
      byRoute,
      byState,
      lostReasons,
      byTag,
      months,
      groups: groups.length,
      groupsValue: groups.reduce((s, l) => s + (Number(l.valor) || 0), 0),
      overdueTasks: scopedTasks.filter(
        (t) => t.fecha && t.fecha < new Date().toISOString().slice(0, 10) && !["Cerrado", "Perdido"].includes(t.estado)
      ).length,
      staleLeads: scoped.filter(
        (l) =>
          l.estado === "Nuevo" &&
          Date.now() - new Date(l.created_at).getTime() > 3600000
      ).length,
    };
  }, [scoped, scopedTasks]);

  const recurrentes = scoped.filter((l) => l.estado === "Cerrado").slice(0, 10);
  const maxMonth = Math.max(1, ...data.months.map((m) => m.leads));
  const maxOrigin = Math.max(1, ...data.byOrigin.map(([, n]) => n));
  const maxRoute = Math.max(1, ...data.byRoute.map(([, n]) => n));

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-gold-400/60 bg-gradient-to-br from-gold-400/10 to-transparent p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-navy-900">Informe diario IA</h2>
            <p className="text-xs text-slate-500">
              Resumen ejecutivo del dia (leads, tareas, pipeline y alertas) generado por el
              agente. Cron automatico a las 08:00.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void generateReport()}
              disabled={reportBusy}
              className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
            >
              {reportBusy ? "Generando…" : "📄 Generar informe de hoy"}
            </button>
            {report ? <AudioReport text={report} lang="es-ES" gender="female" /> : null}
          </div>
        </div>
        {report ? (
          <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-white p-4 text-xs leading-relaxed text-slate-700">
            {report}
          </pre>
        ) : (
          <p className="mt-3 text-xs text-slate-400">
            Sin informe todavia. Generalo con un clic o espera al cron de las 08:00.
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          Clientes recurrentes
        </h3>
        <p className="mb-2 text-xs text-slate-400">
          Leads cerrados (clientes previos) con acción de reactivación comercial.
        </p>
        {recurrentes.length === 0 ? (
          <p className="text-xs text-slate-400">Sin clientes cerrados todavía.</p>
        ) : (
          <ul className="space-y-1">
            {recurrentes.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-1.5 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-700">{l.nombre || "Cliente"}</p>
                  <p className="truncate text-slate-400">
                    {l.ruta_interes || "Ruta"} · {formatMoney(l.valor)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void anotarReactivacion(l)}
                  className="shrink-0 rounded-lg border border-gold-400/60 bg-gold-400/10 px-2.5 py-1 text-[10px] font-semibold text-gold-600 hover:bg-gold-400/20"
                >
                  🎁 Anotar reactivación
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="text-sm font-bold text-navy-900">Panel de dirección</h2>
        <p className="text-xs text-slate-500">
          Conversión, respuesta, previsión y dónde se pierde el dinero.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Conversión", value: `${data.conversion.toFixed(0)} %`, hint: `${data.won} de ${data.total} leads`, tone: "text-emerald-600" },
          { label: "Pipeline abierto", value: formatMoney(data.pipeline), hint: `${data.open} oportunidades`, tone: "text-ocean-600" },
          { label: "Ticket medio ganado", value: formatMoney(data.ticket), hint: `${formatMoney(data.wonValue)} cerrado`, tone: "text-teal-600" },
          {
            label: "Tiempo de respuesta",
            value: data.avgResponse == null ? "—" : `${data.avgResponse.toFixed(1)} h`,
            hint: `${data.staleLeads} leads sin responder`,
            tone: data.staleLeads > 0 ? "text-rose-600" : "text-slate-600",
          },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">{k.label}</p>
            <p className={`mt-1.5 text-xl font-bold ${k.tone}`}>{k.value}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{k.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Últimos 6 meses
          </h3>
          <div className="flex h-40 items-end gap-2">
            {data.months.map((m) => (
              <div key={m.label} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex w-full flex-1 items-end gap-0.5">
                  <div
                    className="w-1/2 rounded-t bg-ocean-200"
                    style={{ height: `${(m.leads / maxMonth) * 100}%` }}
                    title={`${m.leads} leads`}
                  />
                  <div
                    className="w-1/2 rounded-t bg-emerald-400"
                    style={{ height: `${(m.won / maxMonth) * 100}%` }}
                    title={`${m.won} ganados`}
                  />
                </div>
                <span className="text-[10px] capitalize text-slate-400">{m.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-4 text-[10px] text-slate-500">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-ocean-200" /> Leads</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-emerald-400" /> Cerrados</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Por canal de entrada
          </h3>
          <ul className="space-y-2">
            {data.byOrigin.map(([label, n]) => (
              <li key={label} className="text-xs">
                <div className="mb-0.5 flex justify-between text-slate-600">
                  <span className="capitalize">{label}</span>
                  <span className="font-semibold">{n} · {pct(n, data.total)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100">
                  <div className="h-1.5 rounded-full bg-ocean-400" style={{ width: `${(n / maxOrigin) * 100}%` }} />
                </div>
              </li>
            ))}
            {data.byOrigin.length === 0 && <p className="text-xs text-slate-400">Sin datos.</p>}
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Por ruta
          </h3>
          <ul className="space-y-2">
            {data.byRoute.slice(0, 8).map(([label, n]) => (
              <li key={label} className="text-xs">
                <div className="mb-0.5 flex justify-between text-slate-600">
                  <span>{label}</span>
                  <span className="font-semibold">{n}</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100">
                  <div className="h-1.5 rounded-full bg-teal-400" style={{ width: `${(n / maxRoute) * 100}%` }} />
                </div>
              </li>
            ))}
            {data.byRoute.length === 0 && <p className="text-xs text-slate-400">Sin datos.</p>}
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Motivos de pérdida
          </h3>
          {data.lostReasons.length === 0 ? (
            <p className="text-xs text-slate-400">
              Aún no hay leads perdidos con motivo registrado. Cada vez que muevas un lead a
              “Perdido” te pediremos el motivo.
            </p>
          ) : (
            <ul className="space-y-2">
              {data.lostReasons.map(([label, n]) => (
                <li key={label} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-1.5 text-xs">
                  <span className="text-slate-600">{label}</span>
                  <span className="font-semibold text-rose-600">{n}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
            Valor perdido: <strong>{formatMoney(data.lostValue)}</strong>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Grupos detectados</p>
          <p className="mt-1 text-xl font-bold text-navy-900">{data.groups}</p>
          <p className="text-[11px] text-slate-400">{formatMoney(data.groupsValue)} en juego</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Tareas vencidas</p>
          <p className={`mt-1 text-xl font-bold ${data.overdueTasks > 0 ? "text-rose-600" : "text-slate-600"}`}>
            {data.overdueTasks}
          </p>
          <p className="text-[11px] text-slate-400">Requieren acción hoy</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Empresas activas</p>
          <p className="mt-1 text-xl font-bold text-navy-900">{companies.length}</p>
          <p className="text-[11px] text-slate-400">Grupo Piratas de Nabia</p>
        </div>
      </div>

      {data.byTag.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            Etiquetas más usadas
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {data.byTag.map(([tag, n]) => (
              <span key={tag} className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600">
                {tag} <strong>{n}</strong>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
