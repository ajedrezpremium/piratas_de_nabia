"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  ESTADOS,
  RUTAS,
  formatDate,
  formatMoney,
  normalize,
  statusTone,
} from "@/lib/crm";
import type { Company, Contact, Lead, Profile, Task } from "@/lib/crm-types";
import Pipeline from "./crm/Pipeline";
import LeadsPanel from "./crm/LeadsPanel";
import LeadDrawer from "./crm/LeadDrawer";
import QuotesPanel from "./crm/QuotesPanel";
import InsightsPanel from "./crm/InsightsPanel";
import ImportPanel from "./crm/ImportPanel";

export type { Company, Contact, Lead, Task } from "@/lib/crm-types";

interface Props {
  role: string;
  userName: string;
  userEmail: string;
  initialCompanies: Company[];
  initialTasks: Task[];
  initialLeads: Lead[];
  initialContacts: Contact[];
}

type Tab =
  | "hoy"
  | "pipeline"
  | "leads"
  | "presupuestos"
  | "tareas"
  | "informes"
  | "contactos"
  | "empresas"
  | "importar";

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
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const [tab, setTab] = useState<Tab>("hoy");
  const [companyFilter, setCompanyFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [compact, setCompact] = useState(false);
  const [drawerLead, setDrawerLead] = useState<Lead | null>(null);
  const [quoteSeed, setQuoteSeed] = useState<Lead | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [lastSync, setLastSync] = useState<Date>(new Date());

  const searchRef = useRef<HTMLInputElement>(null);
  const leadNameRef = useRef<HTMLInputElement>(null);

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
    valor: "",
    tags: "",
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
  const canWrite = role !== "lectura";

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

  useEffect(() => {
    const supabase = createClient();
    void supabase.auth.getUser().then(({ data }) => {
      setCurrentUserId(data.user?.id ?? null);
    });
    void supabase
      .from("profiles")
      .select("id, full_name, email, role")
      .order("full_name")
      .then(({ data }) => setProfiles((data as Profile[]) ?? []));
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
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "crm_quotes" },
        () => void refresh()
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [refresh]);

  // Atajos: "/" busca, "n" nuevo lead, "Esc" cierra ficha.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing =
        target != null &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
          target.isContentEditable);

      if (event.key === "Escape") {
        setDrawerLead(null);
        return;
      }
      if (typing) return;
      if (event.key === "/") {
        event.preventDefault();
        setTab("leads");
        setTimeout(() => searchRef.current?.focus(), 60);
      } else if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        setTab("leads");
        setTimeout(() => leadNameRef.current?.focus(), 60);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
    const slaLeads = newLeads.filter(
      (l) => Date.now() - new Date(l.created_at).getTime() > 3600 * 1000
    );
    const confirmed = scopedTasks.filter(
      (t) => t.estado === "Reserva confirmada"
    );
    const myLeads = scopedLeads.filter((l) => l.assigned_to === currentUserId);
    const leadValue = scopedLeads
      .filter((l) => !["Cerrado", "Perdido"].includes(l.estado))
      .reduce((sum, l) => sum + (Number(l.valor) || 0), 0);
    const staleQuotes = scopedLeads.filter(
      (l) =>
        l.estado === "Presupuesto" &&
        Date.now() - new Date(l.updated_at || l.created_at).getTime() > 7 * 86400000
    );

    return {
      open: open.length,
      overdue: overdue.length,
      dueToday: dueToday.length,
      pipeline,
      leadValue,
      newLeads: newLeads.length,
      leadsToday: leadsToday.length,
      staleLeads: slaLeads.length,
      confirmed: confirmed.length,
      myLeads: myLeads.length,
      staleQuotes: staleQuotes.length,
      todayTasks: [...overdue, ...dueToday].slice(0, 8),
      urgentLeads: newLeads.slice(0, 8),
    };
  }, [scopedTasks, scopedLeads, currentUserId]);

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

  function toast(message: string, tone: "ok" | "error" = "ok") {
    if (tone === "error") {
      setErrorMsg(message);
      setNotice(null);
    } else {
      setNotice(message);
      setErrorMsg(null);
    }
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

    const emailKey = normalize(leadForm.email);
    const phoneKey = leadForm.telefono.replace(/[^\d]/g, "");
    const duplicate = leads.find(
      (l) =>
        (emailKey && normalize(l.email) === emailKey) ||
        (phoneKey.length >= 6 &&
          (l.telefono ?? "").replace(/[^\d]/g, "") === phoneKey)
    );
    if (
      duplicate &&
      !window.confirm(
        `Ya existe un lead con ese contacto: ${duplicate.nombre || "sin nombre"}. ¿Crear otro igualmente?`
      )
    ) {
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
      valor: leadForm.valor ? Number(leadForm.valor) : null,
      tags: leadForm.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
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
      valor: "",
      tags: "",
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

  async function updateTaskStatus(id: string, estado: string) {
    resetMessages();
    const supabase = createClient();
    const { error } = await supabase
      .from("crm_tasks")
      .update({ estado })
      .eq("id", id);
    if (error) {
      setErrorMsg(`No se pudo actualizar el estado: ${error.message}`);
      return;
    }
    setNotice("Estado actualizado.");
    await refresh();
  }

  async function handleLeadStatus(lead: Lead, estado: string) {
    resetMessages();
    if (estado === "Perdido" && !lead.lost_reason) {
      setDrawerLead({ ...lead, estado: "Perdido" });
      setNotice("Indica el motivo de pérdida en la ficha y pulsa Guardar.");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase
      .from("leads")
      .update({
        estado,
        lost_reason: estado === "Perdido" ? lead.lost_reason ?? null : null,
      })
      .eq("id", lead.id);
    if (error) {
      setErrorMsg(`No se pudo actualizar el estado: ${error.message}`);
      return;
    }
    setNotice(`Lead movido a “${estado}”.`);
    await refresh();
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "hoy", label: "Mi día" },
    { id: "pipeline", label: "Pipeline" },
    { id: "leads", label: "Leads" },
    { id: "presupuestos", label: "Presupuestos" },
    { id: "tareas", label: "Tareas" },
    { id: "informes", label: "Informes" },
    { id: "contactos", label: "Contactos" },
    { id: "empresas", label: "Empresas" },
    { id: "importar", label: "Importar" },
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

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400">
              🔎
            </span>
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") setTab("leads");
              }}
              placeholder="Buscar lead… ( / )"
              className="w-44 rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-2 text-sm text-slate-700 focus:border-ocean-500 focus:outline-none sm:w-56"
            />
          </div>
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
            onClick={() => setCompact((v) => !v)}
            className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
              compact
                ? "border-navy-900 bg-navy-900 text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
            title="Densidad compacta"
          >
            {compact ? "Compacto ✓" : "Compacto"}
          </button>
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
            className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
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
                hint: `${kpis.newLeads} sin atender · ${kpis.myLeads} míos`,
                tone: "text-sky-600",
              },
              {
                label: "Tareas abiertas",
                value: kpis.open,
                hint: `${kpis.dueToday} para hoy`,
                tone: "text-indigo-600",
              },
              {
                label: "Sin respuesta +1 h",
                value: kpis.staleLeads,
                hint: "SLA incumplido",
                tone: kpis.staleLeads > 0 ? "text-rose-600" : "text-slate-400",
              },
              {
                label: "Pipeline abierto",
                value: formatMoney(kpis.leadValue),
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <span>
                <strong>{kpis.staleLeads}</strong> leads llevan más de 1 h sin
                primera respuesta. Es la prioridad de hoy.
              </span>
              <button
                type="button"
                onClick={() => setTab("leads")}
                className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                Ver leads →
              </button>
            </div>
          )}

          {kpis.staleQuotes > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <strong>{kpis.staleQuotes}</strong> leads en presupuesto llevan más de 7
              días sin avance. Prioridad de recuperación comercial.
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
                          void updateTaskStatus(t.id, e.target.value)
                        }
                        className={`rounded-full border px-2 py-1 text-[11px] font-semibold ${statusTone(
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
                        <button
                          type="button"
                          onClick={() => setDrawerLead(l)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-sm font-semibold text-slate-800 hover:text-ocean-700">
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
                        </button>
                        <select
                          value={l.estado}
                          onChange={(e) =>
                            void handleLeadStatus(l, e.target.value)
                          }
                          className={`shrink-0 rounded-full border px-2 py-1 text-[11px] font-semibold ${statusTone(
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

      {/* PIPELINE */}
      {tab === "pipeline" && (
        <Pipeline
          leads={scopedLeads}
          canWrite={canWrite}
          onOpen={(lead) => setDrawerLead(lead)}
          onStatusChange={(lead, estado) => void handleLeadStatus(lead, estado)}
        />
      )}

      {/* LEADS */}
      {tab === "leads" && (
        <div className="space-y-5">
          <form onSubmit={handleCreateLead} className={cardCls}>
            <h2 className="mb-4 text-sm font-bold text-navy-900">
              Nuevo lead (entrada manual){" "}
              <span className="ml-2 text-[11px] font-normal text-slate-400">
                atajo: N
              </span>
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className={labelCls}>Nombre *</label>
                <input
                  ref={leadNameRef}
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
              <div>
                <label className={labelCls}>Valor estimado (€)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className={inputCls}
                  value={leadForm.valor}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, valor: e.target.value })
                  }
                  placeholder="0"
                />
              </div>
              <div>
                <label className={labelCls}>Etiquetas</label>
                <input
                  className={inputCls}
                  value={leadForm.tags}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, tags: e.target.value })
                  }
                  placeholder="grupo, colegio, vip"
                />
              </div>
              <div>
                <label className={labelCls}>Estado inicial</label>
                <select
                  className={inputCls}
                  value={leadForm.estado}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, estado: e.target.value })
                  }
                >
                  {ESTADOS.map((e) => (
                    <option key={e} value={e}>
                      {e}
                    </option>
                  ))}
                </select>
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

          <LeadsPanel
            leads={scopedLeads}
            companies={companies}
            companyFilter={companyFilter}
            query={query}
            canWrite={canWrite}
            currentUserId={currentUserId}
            compact={compact}
            onQueryChange={setQuery}
            onOpen={(lead) => setDrawerLead(lead)}
            onStatusChange={(lead, estado) => void handleLeadStatus(lead, estado)}
            onToast={toast}
          />
        </div>
      )}

      {/* PRESUPUESTOS */}
      {tab === "presupuestos" && (
        <QuotesPanel
          companyId={companyFilter !== "all" ? companyFilter : null}
          companies={companies}
          leads={leads}
          canWrite={canWrite}
          seedLead={quoteSeed}
          onSeedConsumed={() => setQuoteSeed(null)}
          onToast={toast}
        />
      )}

      {/* INFORMES */}
      {tab === "informes" && (
        <InsightsPanel
          leads={leads}
          tasks={tasks}
          companies={companies}
          companyFilter={companyFilter}
        />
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
                            void updateTaskStatus(t.id, e.target.value)
                          }
                          className={`rounded-full border px-2 py-1 text-[11px] font-semibold ${statusTone(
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

      {/* IMPORTAR */}
      {tab === "importar" && (
        <ImportPanel
          companies={companies}
          leads={leads}
          companyFilter={companyFilter}
          canWrite={canWrite}
          onImported={refresh}
          onToast={toast}
        />
      )}

      {/* FICHA 360 */}
      {drawerLead && (
        <LeadDrawer
          lead={drawerLead}
          companyName={companyLabel(drawerLead.company_id)}
          canWrite={canWrite}
          profiles={profiles}
          onClose={() => setDrawerLead(null)}
          onChanged={refresh}
          onCreateQuote={(lead) => {
            setQuoteSeed(lead);
            setDrawerLead(null);
            setTab("presupuestos");
          }}
          onToast={toast}
        />
      )}
    </div>
  );
}
