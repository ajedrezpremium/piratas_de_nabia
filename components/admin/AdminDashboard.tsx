"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export interface Company {
  id: string;
  name: string;
  slug: string | null;
}

export interface Task {
  id: string;
  company_id: string | null;
  cliente: string;
  proyecto: string | null;
  responsable: string | null;
  estado: string;
  proxima_accion: string | null;
  fecha: string | null;
  valor: string | null;
  notes: string | null;
  created_at: string;
}

export interface Lead {
  id: string;
  company_id: string | null;
  nombre: string | null;
  email: string | null;
  telefono: string | null;
  ruta_interes: string | null;
  fecha_deseada: string | null;
  personas: number | null;
  mensaje: string | null;
  origen: string | null;
  estado: string;
  created_at: string;
}

export interface Contact {
  id: string;
  company_id: string | null;
  nombre: string;
  cargo: string | null;
  email: string | null;
  telefono: string | null;
  web: string | null;
  notes: string | null;
  created_at: string;
}

interface Props {
  role: string;
  userName: string;
  userEmail: string;
  initialCompanies: Company[];
  initialTasks: Task[];
  initialLeads: Lead[];
  initialContacts: Contact[];
}

const ESTADOS = [
  "Nuevo",
  "Contactado",
  "Presupuesto",
  "Reserva confirmada",
  "Cerrado",
  "Perdido",
];

const RUTAS = [
  "Islas Cíes",
  "Isla de Ons",
  "San Simón",
  "Ruta del Mejillón",
  "Moaña-Vigo",
  "Sálvora y Ons",
  "Grupos / eventos",
  "Otro",
];

const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-ocean-500 focus:outline-none focus:ring-2 focus:ring-ocean-500/20";
const labelCls =
  "mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500";
const cardCls = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const btnPrimary =
  "rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60";

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value.length <= 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatMoney(value: string | null | undefined) {
  const n = Number(value);
  if (!value || Number.isNaN(n) || n === 0) return "—";
  return n.toLocaleString("es-ES", { style: "currency", currency: "EUR" });
}

function estadoTone(estado: string) {
  switch (estado) {
    case "Nuevo":
      return "border-sky-200 bg-sky-50 text-sky-700";
    case "Contactado":
      return "border-indigo-200 bg-indigo-50 text-indigo-700";
    case "Presupuesto":
      return "border-amber-200 bg-amber-50 text-amber-700";
    case "Reserva confirmada":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "Cerrado":
      return "border-slate-200 bg-slate-100 text-slate-600";
    case "Perdido":
      return "border-rose-200 bg-rose-50 text-rose-700";
    default:
      return "border-slate-200 bg-slate-100 text-slate-600";
  }
}

export default function AdminDashboard({
  role,
  userName,
  userEmail,
  initialCompanies,
  initialTasks,
  initialLeads,
  initialContacts,
}: Props) {
  const [companies, setCompanies] = useState<Company[]>(initialCompanies);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [leads, setLeads] = useState<Lead[]>(initialLeads);
  const [contacts, setContacts] = useState<Contact[]>(initialContacts);

  const [tab, setTab] = useState<
    "hoy" | "tareas" | "leads" | "contactos" | "empresas"
  >("hoy");
  const [companyFilter, setCompanyFilter] = useState("all");
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [lastSync, setLastSync] = useState<Date>(new Date());

  const [taskForm, setTaskForm] = useState({
    cliente: "",
    proyecto: "",
    responsable: "",
    estado: "Nuevo",
    proxima_accion: "",
    fecha: "",
    valor: "",
    notes: "",
  });

  const [leadForm, setLeadForm] = useState({
    nombre: "",
    email: "",
    telefono: "",
    ruta_interes: "",
    fecha_deseada: "",
    personas: "",
    mensaje: "",
    estado: "Nuevo",
  });

  const [contactForm, setContactForm] = useState({
    nombre: "",
    cargo: "",
    email: "",
    telefono: "",
    web: "",
    notes: "",
  });

  const [companyForm, setCompanyForm] = useState({ name: "", slug: "" });

  const isAdmin = role === "admin";

  const refresh = useCallback(async () => {
    const supabase = createClient();
    const [c, t, l, co] = await Promise.all([
      supabase.from("companies").select("id, name, slug").order("name"),
      supabase
        .from("crm_tasks")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300),
      supabase
        .from("leads")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300),
      supabase.from("crm_contacts").select("*").order("nombre").limit(300),
    ]);

    if (c.data) setCompanies(c.data);
    if (t.data) setTasks(t.data);
    if (l.data) setLeads(l.data);
    if (co.data) setContacts(co.data);
    setLastSync(new Date());
  }, []);

  // Tiempo real: cualquier cambio en Supabase refresca el panel.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("crm-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "crm_tasks" },
        () => void refresh()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "leads" },
        () => void refresh()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "crm_contacts" },
        () => void refresh()
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [refresh]);

  const scopedTasks = useMemo(
    () =>
      companyFilter === "all"
        ? tasks
        : tasks.filter((t) => t.company_id === companyFilter),
    [tasks, companyFilter]
  );

  const scopedLeads = useMemo(
    () =>
      companyFilter === "all"
        ? leads
        : leads.filter((l) => l.company_id === companyFilter),
    [leads, companyFilter]
  );

  const scopedContacts = useMemo(
    () =>
      companyFilter === "all"
        ? contacts
        : contacts.filter((c) => c.company_id === companyFilter),
    [contacts, companyFilter]
  );

  const kpis = useMemo(() => {
    const today = todayISO();
    const open = scopedTasks.filter(
      (t) => !["Cerrado", "Perdido"].includes(t.estado)
    );
    const overdue = open.filter((t) => t.fecha && t.fecha < today);
    const dueToday = open.filter((t) => t.fecha === today);
    const pipeline = open.reduce((sum, t) => sum + (Number(t.valor) || 0), 0);
    const newLeads = scopedLeads.filter((l) => l.estado === "Nuevo");
    const leadsToday = scopedLeads.filter(
      (l) => l.created_at.slice(0, 10) === today
    );
    const staleLeads = newLeads.filter(
      (l) => Date.now() - new Date(l.created_at).getTime() > 24 * 3600 * 1000
    );
    const confirmed = scopedTasks.filter(
      (t) => t.estado === "Reserva confirmada"
    );

    return {
      open: open.length,
      overdue: overdue.length,
      dueToday: dueToday.length,
      pipeline,
      newLeads: newLeads.length,
      leadsToday: leadsToday.length,
      staleLeads: staleLeads.length,
      confirmed: confirmed.length,
      todayTasks: [...overdue, ...dueToday].slice(0, 8),
      urgentLeads: newLeads.slice(0, 8),
    };
  }, [scopedTasks, scopedLeads]);

  function companyLabel(id: string | null) {
    if (!id) return "—";
    return companies.find((c) => c.id === id)?.name || "—";
  }

  function defaultCompanyId() {
    if (companyFilter !== "all") return companyFilter;
    return companies[0]?.id ?? null;
  }

  function resetMessages() {
    setNotice(null);
    setErrorMsg(null);
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    if (!taskForm.cliente.trim()) {
      setErrorMsg("El cliente es obligatorio.");
      return;
    }
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase.from("crm_tasks").insert({
      company_id: defaultCompanyId(),
      cliente: taskForm.cliente.trim(),
      proyecto: taskForm.proyecto,
      responsable: taskForm.responsable,
      estado: taskForm.estado,
      proxima_accion: taskForm.proxima_accion,
      fecha: taskForm.fecha || "",
      valor: taskForm.valor,
      notes: taskForm.notes,
    });
    setSaving(false);

    if (error) {
      setErrorMsg(`No se pudo crear la tarea: ${error.message}`);
      return;
    }
    setTaskForm({
      cliente: "",
      proyecto: "",
      responsable: "",
      estado: "Nuevo",
      proxima_accion: "",
      fecha: "",
      valor: "",
      notes: "",
    });
    setNotice("Tarea creada correctamente.");
    await refresh();
  }

  async function handleCreateLead(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    if (!leadForm.nombre.trim()) {
      setErrorMsg("El nombre es obligatorio.");
      return;
    }
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase.from("leads").insert({
      company_id: defaultCompanyId(),
      nombre: leadForm.nombre.trim(),
      email: leadForm.email,
      telefono: leadForm.telefono,
      ruta_interes: leadForm.ruta_interes,
      fecha_deseada: leadForm.fecha_deseada || null,
      personas: leadForm.personas ? Number(leadForm.personas) : null,
      mensaje: leadForm.mensaje,
      origen: "manual",
      estado: leadForm.estado,
    });
    setSaving(false);

    if (error) {
      setErrorMsg(`No se pudo crear el lead: ${error.message}`);
      return;
    }
    setLeadForm({
      nombre: "",
      email: "",
      telefono: "",
      ruta_interes: "",
      fecha_deseada: "",
      personas: "",
      mensaje: "",
      estado: "Nuevo",
    });
    setNotice("Lead creado correctamente.");
    await refresh();
  }

  async function handleCreateContact(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    if (!contactForm.nombre.trim()) {
      setErrorMsg("El nombre es obligatorio.");
      return;
    }
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase.from("crm_contacts").insert({
      company_id: defaultCompanyId(),
      nombre: contactForm.nombre.trim(),
      cargo: contactForm.cargo,
      email: contactForm.email,
      telefono: contactForm.telefono,
      web: contactForm.web,
      notes: contactForm.notes,
      origen: "manual",
    });
    setSaving(false);

    if (error) {
      setErrorMsg(`No se pudo crear el contacto: ${error.message}`);
      return;
    }
    setContactForm({
      nombre: "",
      cargo: "",
      email: "",
      telefono: "",
      web: "",
      notes: "",
    });
    setNotice("Contacto creado correctamente.");
    await refresh();
  }

  async function handleCreateCompany(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    if (!companyForm.name.trim()) {
      setErrorMsg("El nombre de la empresa es obligatorio.");
      return;
    }
    setSaving(true);
    const supabase = createClient();
    const slug =
      companyForm.slug.trim() ||
      companyForm.name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

    const { error } = await supabase
      .from("companies")
      .insert({ name: companyForm.name.trim(), slug });
    setSaving(false);

    if (error) {
      setErrorMsg(`No se pudo crear la empresa: ${error.message}`);
      return;
    }
    setCompanyForm({ name: "", slug: "" });
    setNotice("Empresa creada correctamente.");
    await refresh();
  }

  async function updateStatus(
    table: "crm_tasks" | "leads",
    id: string,
    estado: string
  ) {
    resetMessages();
    const supabase = createClient();
    const { error } = await supabase.from(table).update({ estado }).eq("id", id);
    if (error) {
      setErrorMsg(`No se pudo actualizar el estado: ${error.message}`);
      return;
    }
    setNotice("Estado actualizado.");
    await refresh();
  }

  const tabs: { id: typeof tab; label: string }[] = [
    { id: "hoy", label: "Mi día" },
    { id: "tareas", label: "Tareas" },
    { id: "leads", label: "Leads" },
    { id: "contactos", label: "Contactos" },
    { id: "empresas", label: "Empresas" },
  ];

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ocean-600">
            Panel de decisiones
          </p>
          <h1 className="mt-1 text-2xl font-bold text-navy-900 sm:text-3xl">
            Hola, {userName.split(" ")[0] || "equipo"} 👋
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {new Date().toLocaleDateString("es-ES", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
            {" · "}Actualizado{" "}
            {lastSync.toLocaleTimeString("es-ES", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-ocean-500 focus:outline-none"
          >
            <option value="all">Todas las empresas</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            onClick={() => void refresh()}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Actualizar
          </button>
        </div>
      </div>

      {/* Avisos */}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {companies.length === 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="font-semibold">
            Tu usuario aún no tiene empresa asignada.
          </p>
          <p className="mt-1">
            Ejecuta esto en Supabase → SQL Editor para activar tu acceso como
            administradora:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-amber-100/70 p-3 text-xs leading-relaxed">
{`UPDATE public.profiles SET role = 'admin'
WHERE email = '${userEmail}';

INSERT INTO public.company_members (user_id, company_id, role)
SELECT p.id, c.id, 'admin'
FROM public.profiles p, public.companies c
WHERE p.email = '${userEmail}' AND c.slug = 'piratas-de-nabia'
ON CONFLICT DO NOTHING;`}
          </pre>
          <p className="mt-2 text-xs text-amber-800/80">
            Después pulsa “Actualizar” o recarga la página.
          </p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              tab === t.id
                ? "bg-navy-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* MI DÍA */}
      {tab === "hoy" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              {
                label: "Leads nuevos hoy",
                value: kpis.leadsToday,
                hint: `${kpis.newLeads} sin atender`,
                tone: "text-sky-600",
              },
              {
                label: "Tareas abiertas",
                value: kpis.open,
                hint: `${kpis.dueToday} para hoy`,
                tone: "text-indigo-600",
              },
              {
                label: "Vencidas",
                value: kpis.overdue,
                hint: "requieren acción",
                tone: kpis.overdue > 0 ? "text-rose-600" : "text-slate-400",
              },
              {
                label: "Pipeline abierto",
                value: formatMoney(String(kpis.pipeline)),
                hint: `${kpis.confirmed} reservas confirmadas`,
                tone: "text-emerald-600",
              },
            ].map((k) => (
              <div key={k.label} className={cardCls}>
                <p className="text-xs font-medium text-slate-500">{k.label}</p>
                <p className={`mt-2 text-2xl font-bold ${k.tone}`}>{k.value}</p>
                <p className="mt-1 text-xs text-slate-400">{k.hint}</p>
              </div>
            ))}
          </div>

          {kpis.staleLeads > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <strong>{kpis.staleLeads}</strong> leads llevan más de 24h sin
              respuesta. Es la prioridad de hoy.
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <div className={cardCls}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-bold text-navy-900">
                  Tareas para hoy y vencidas
                </h2>
                <span className="text-xs text-slate-400">
                  {kpis.todayTasks.length}
                </span>
              </div>
              {kpis.todayTasks.length === 0 ? (
                <p className="text-sm text-slate-400">
                  Nada urgente. Buen trabajo.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {kpis.todayTasks.map((t) => (
                    <li key={t.id} className="flex items-start gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {t.cliente}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {t.proxima_accion || t.proyecto || "Sin próxima acción"}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {formatDate(t.fecha)} · {companyLabel(t.company_id)}
                        </p>
                      </div>
                      <select
                        value={t.estado}
                        onChange={(e) =>
                          void updateStatus("crm_tasks", t.id, e.target.value)
                        }
                        className={`rounded-full border px-2 py-1 text-[11px] font-semibold ${estadoTone(
                          t.estado
                        )}`}
                      >
                        {ESTADOS.map((e) => (
                          <option key={e} value={e}>
                            {e}
                          </option>
                        ))}
                      </select>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className={cardCls}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-bold text-navy-900">Leads nuevos</h2>
                <span className="text-xs text-slate-400">
                  {kpis.urgentLeads.length}
                </span>
              </div>
              {kpis.urgentLeads.length === 0 ? (
                <p className="text-sm text-slate-400">
                  No hay leads nuevos. Cuando entren, aparecerán aquí al instante.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {kpis.urgentLeads.map((l) => (
                    <li key={l.id} className="py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-800">
                            {l.nombre || "Sin nombre"}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {l.ruta_interes || "Ruta por definir"}
                            {l.personas ? ` · ${l.personas} pax` : ""}
                          </p>
                          <p className="mt-1 truncate text-[11px] text-slate-400">
                            {l.email || l.telefono || "Sin contacto"} ·{" "}
                            {formatDate(l.created_at)}
                          </p>
                        </div>
                        <select
                          value={l.estado}
                          onChange={(e) =>
                            void updateStatus("leads", l.id, e.target.value)
                          }
                          className={`shrink-0 rounded-full border px-2 py-1 text-[11px] font-semibold ${estadoTone(
                            l.estado
                          )}`}
                        >
                          {ESTADOS.map((e) => (
                            <option key={e} value={e}>
                              {e}
                            </option>
                          ))}
                        </select>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAREAS */}
      {tab === "tareas" && (
        <div className="space-y-6">
          <form onSubmit={handleCreateTask} className={cardCls}>
            <h2 className="mb-4 text-sm font-bold text-navy-900">
              Nueva tarea / oportunidad
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className={labelCls}>Cliente *</label>
                <input
                  className={inputCls}
                  value={taskForm.cliente}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, cliente: e.target.value })
                  }
                  placeholder="Nombre del cliente"
                />
              </div>
              <div>
                <label className={labelCls}>Proyecto</label>
                <input
                  className={inputCls}
                  value={taskForm.proyecto}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, proyecto: e.target.value })
                  }
                  placeholder="Ej. Grupo escolar 80 pax"
                />
              </div>
              <div>
                <label className={labelCls}>Responsable</label>
                <input
                  className={inputCls}
                  value={taskForm.responsable}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, responsable: e.target.value })
                  }
                  placeholder="Quién lo lleva"
                />
              </div>
              <div>
                <label className={labelCls}>Estado</label>
                <select
                  className={inputCls}
                  value={taskForm.estado}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, estado: e.target.value })
                  }
                >
                  {ESTADOS.map((e) => (
                    <option key={e} value={e}>
                      {e}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Próxima acción</label>
                <input
                  className={inputCls}
                  value={taskForm.proxima_accion}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, proxima_accion: e.target.value })
                  }
                  placeholder="Llamar, enviar presupuesto…"
                />
              </div>
              <div>
                <label className={labelCls}>Fecha</label>
                <input
                  type="date"
                  className={inputCls}
                  value={taskForm.fecha}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, fecha: e.target.value })
                  }
                />
              </div>
              <div>
                <label className={labelCls}>Valor (€)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className={inputCls}
                  value={taskForm.valor}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, valor: e.target.value })
                  }
                  placeholder="0"
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Notas</label>
                <input
                  className={inputCls}
                  value={taskForm.notes}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, notes: e.target.value })
                  }
                  placeholder="Detalles útiles"
                />
              </div>
            </div>
            <div className="mt-4">
              <button type="submit" disabled={saving} className={btnPrimary}>
                {saving ? "Guardando…" : "Crear tarea"}
              </button>
            </div>
          </form>

          <div className={cardCls}>
            <h2 className="mb-4 text-sm font-bold text-navy-900">
              Tareas ({scopedTasks.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-3 font-semibold">Cliente</th>
                    <th className="py-2 pr-3 font-semibold">Proyecto</th>
                    <th className="py-2 pr-3 font-semibold">Responsable</th>
                    <th className="py-2 pr-3 font-semibold">Estado</th>
                    <th className="py-2 pr-3 font-semibold">Próxima acción</th>
                    <th className="py-2 pr-3 font-semibold">Fecha</th>
                    <th className="py-2 pr-3 font-semibold">Valor</th>
                    <th className="py-2 font-semibold">Empresa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scopedTasks.map((t) => (
                    <tr key={t.id} className="text-slate-700">
                      <td className="py-3 pr-3 font-semibold text-slate-800">
                        {t.cliente}
                      </td>
                      <td className="py-3 pr-3">{t.proyecto || "—"}</td>
                      <td className="py-3 pr-3">{t.responsable || "—"}</td>
                      <td className="py-3 pr-3">
                        <select
                          value={t.estado}
                          onChange={(e) =>
                            void updateStatus("crm_tasks", t.id, e.target.value)
                          }
                          className={`rounded-full border px-2 py-1 text-[11px] font-semibold ${estadoTone(
                            t.estado
                          )}`}
                        >
                          {ESTADOS.map((e) => (
                            <option key={e} value={e}>
                              {e}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pr-3">{t.proxima_accion || "—"}</td>
                      <td className="py-3 pr-3">{formatDate(t.fecha)}</td>
                      <td className="py-3 pr-3">{formatMoney(t.valor)}</td>
                      <td className="py-3">{companyLabel(t.company_id)}</td>
                    </tr>
                  ))}
                  {scopedTasks.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No hay tareas todavía.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* LEADS */}
      {tab === "leads" && (
        <div className="space-y-6">
          <form onSubmit={handleCreateLead} className={cardCls}>
            <h2 className="mb-4 text-sm font-bold text-navy-900">
              Nuevo lead (entrada manual)
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className={labelCls}>Nombre *</label>
                <input
                  className={inputCls}
                  value={leadForm.nombre}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, nombre: e.target.value })
                  }
                  placeholder="Nombre y apellidos"
                />
              </div>
              <div>
                <label className={labelCls}>Email</label>
                <input
                  type="email"
                  className={inputCls}
                  value={leadForm.email}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, email: e.target.value })
                  }
                  placeholder="email@ejemplo.com"
                />
              </div>
              <div>
                <label className={labelCls}>Teléfono</label>
                <input
                  className={inputCls}
                  value={leadForm.telefono}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, telefono: e.target.value })
                  }
                  placeholder="+34 600 000 000"
                />
              </div>
              <div>
                <label className={labelCls}>Ruta de interés</label>
                <select
                  className={inputCls}
                  value={leadForm.ruta_interes}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, ruta_interes: e.target.value })
                  }
                >
                  <option value="">Selecciona…</option>
                  {RUTAS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Fecha deseada</label>
                <input
                  type="date"
                  className={inputCls}
                  value={leadForm.fecha_deseada}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, fecha_deseada: e.target.value })
                  }
                />
              </div>
              <div>
                <label className={labelCls}>Personas</label>
                <input
                  type="number"
                  min="1"
                  className={inputCls}
                  value={leadForm.personas}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, personas: e.target.value })
                  }
                  placeholder="2"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className={labelCls}>Mensaje</label>
                <input
                  className={inputCls}
                  value={leadForm.mensaje}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, mensaje: e.target.value })
                  }
                  placeholder="Qué necesita el cliente"
                />
              </div>
            </div>
            <div className="mt-4">
              <button type="submit" disabled={saving} className={btnPrimary}>
                {saving ? "Guardando…" : "Crear lead"}
              </button>
            </div>
          </form>

          <div className={cardCls}>
            <h2 className="mb-4 text-sm font-bold text-navy-900">
              Leads ({scopedLeads.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-3 font-semibold">Nombre</th>
                    <th className="py-2 pr-3 font-semibold">Contacto</th>
                    <th className="py-2 pr-3 font-semibold">Ruta</th>
                    <th className="py-2 pr-3 font-semibold">Fecha</th>
                    <th className="py-2 pr-3 font-semibold">Pax</th>
                    <th className="py-2 pr-3 font-semibold">Estado</th>
                    <th className="py-2 pr-3 font-semibold">Origen</th>
                    <th className="py-2 font-semibold">Creado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scopedLeads.map((l) => (
                    <tr key={l.id} className="text-slate-700">
                      <td className="py-3 pr-3 font-semibold text-slate-800">
                        {l.nombre || "—"}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="text-xs">
                          <p>{l.email || "—"}</p>
                          <p className="text-slate-400">{l.telefono || ""}</p>
                        </div>
                      </td>
                      <td className="py-3 pr-3">{l.ruta_interes || "—"}</td>
                      <td className="py-3 pr-3">{formatDate(l.fecha_deseada)}</td>
                      <td className="py-3 pr-3">{l.personas ?? "—"}</td>
                      <td className="py-3 pr-3">
                        <select
                          value={l.estado}
                          onChange={(e) =>
                            void updateStatus("leads", l.id, e.target.value)
                          }
                          className={`rounded-full border px-2 py-1 text-[11px] font-semibold ${estadoTone(
                            l.estado
                          )}`}
                        >
                          {ESTADOS.map((e) => (
                            <option key={e} value={e}>
                              {e}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pr-3 capitalize">{l.origen || "—"}</td>
                      <td className="py-3">{formatDate(l.created_at)}</td>
                    </tr>
                  ))}
                  {scopedLeads.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No hay leads todavía.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CONTACTOS */}
      {tab === "contactos" && (
        <div className="space-y-6">
          <form onSubmit={handleCreateContact} className={cardCls}>
            <h2 className="mb-4 text-sm font-bold text-navy-900">
              Nuevo contacto
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className={labelCls}>Nombre *</label>
                <input
                  className={inputCls}
                  value={contactForm.nombre}
                  onChange={(e) =>
                    setContactForm({ ...contactForm, nombre: e.target.value })
                  }
                  placeholder="Nombre y apellidos"
                />
              </div>
              <div>
                <label className={labelCls}>Cargo</label>
                <input
                  className={inputCls}
                  value={contactForm.cargo}
                  onChange={(e) =>
                    setContactForm({ ...contactForm, cargo: e.target.value })
                  }
                  placeholder="Administradora, comercial…"
                />
              </div>
              <div>
                <label className={labelCls}>Email</label>
                <input
                  type="email"
                  className={inputCls}
                  value={contactForm.email}
                  onChange={(e) =>
                    setContactForm({ ...contactForm, email: e.target.value })
                  }
                  placeholder="email@ejemplo.com"
                />
              </div>
              <div>
                <label className={labelCls}>Teléfono</label>
                <input
                  className={inputCls}
                  value={contactForm.telefono}
                  onChange={(e) =>
                    setContactForm({ ...contactForm, telefono: e.target.value })
                  }
                  placeholder="+34 600 000 000"
                />
              </div>
              <div>
                <label className={labelCls}>Web</label>
                <input
                  className={inputCls}
                  value={contactForm.web}
                  onChange={(e) =>
                    setContactForm({ ...contactForm, web: e.target.value })
                  }
                  placeholder="https://…"
                />
              </div>
              <div>
                <label className={labelCls}>Notas</label>
                <input
                  className={inputCls}
                  value={contactForm.notes}
                  onChange={(e) =>
                    setContactForm({ ...contactForm, notes: e.target.value })
                  }
                  placeholder="Contexto"
                />
              </div>
            </div>
            <div className="mt-4">
              <button type="submit" disabled={saving} className={btnPrimary}>
                {saving ? "Guardando…" : "Crear contacto"}
              </button>
            </div>
          </form>

          <div className={cardCls}>
            <h2 className="mb-4 text-sm font-bold text-navy-900">
              Contactos ({scopedContacts.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-3 font-semibold">Nombre</th>
                    <th className="py-2 pr-3 font-semibold">Cargo</th>
                    <th className="py-2 pr-3 font-semibold">Email</th>
                    <th className="py-2 pr-3 font-semibold">Teléfono</th>
                    <th className="py-2 pr-3 font-semibold">Web</th>
                    <th className="py-2 font-semibold">Empresa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scopedContacts.map((c) => (
                    <tr key={c.id} className="text-slate-700">
                      <td className="py-3 pr-3 font-semibold text-slate-800">
                        {c.nombre}
                      </td>
                      <td className="py-3 pr-3">{c.cargo || "—"}</td>
                      <td className="py-3 pr-3">
                        {c.email ? (
                          <a
                            href={`mailto:${c.email}`}
                            className="text-ocean-600 hover:underline"
                          >
                            {c.email}
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3 pr-3">{c.telefono || "—"}</td>
                      <td className="py-3 pr-3">{c.web || "—"}</td>
                      <td className="py-3">{companyLabel(c.company_id)}</td>
                    </tr>
                  ))}
                  {scopedContacts.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No hay contactos todavía.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* EMPRESAS */}
      {tab === "empresas" && (
        <div className="space-y-6">
          {isAdmin && (
            <form onSubmit={handleCreateCompany} className={cardCls}>
              <h2 className="mb-4 text-sm font-bold text-navy-900">
                Añadir empresa del grupo
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Nombre *</label>
                  <input
                    className={inputCls}
                    value={companyForm.name}
                    onChange={(e) =>
                      setCompanyForm({ ...companyForm, name: e.target.value })
                    }
                    placeholder="Ej. Grupo Acuña Ons"
                  />
                </div>
                <div>
                  <label className={labelCls}>Slug (opcional)</label>
                  <input
                    className={inputCls}
                    value={companyForm.slug}
                    onChange={(e) =>
                      setCompanyForm({ ...companyForm, slug: e.target.value })
                    }
                    placeholder="grupo-acuna-ons"
                  />
                </div>
              </div>
              <div className="mt-4">
                <button type="submit" disabled={saving} className={btnPrimary}>
                  {saving ? "Guardando…" : "Crear empresa"}
                </button>
              </div>
            </form>
          )}

          <div className={cardCls}>
            <h2 className="mb-4 text-sm font-bold text-navy-900">
              Empresas ({companies.length})
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {companies.map((c) => {
                const count = tasks.filter((t) => t.company_id === c.id).length;
                return (
                  <div
                    key={c.id}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <p className="font-semibold text-slate-800">{c.name}</p>
                    <p className="text-xs text-slate-400">{c.slug || "—"}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      {count} tarea{count === 1 ? "" : "s"} ·{" "}
                      {leads.filter((l) => l.company_id === c.id).length} leads
                    </p>
                  </div>
                );
              })}
              {companies.length === 0 && (
                <p className="text-sm text-slate-400">
                  No hay empresas visibles para tu usuario.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
