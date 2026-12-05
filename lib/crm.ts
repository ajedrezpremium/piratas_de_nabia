export const ESTADOS = [
  "Nuevo",
  "Contactado",
  "Presupuesto",
  "Reserva confirmada",
  "Cerrado",
  "Perdido",
] as const;

export type Estado = (typeof ESTADOS)[number];

export const RUTAS = [
  "Islas Cíes",
  "Isla de Ons",
  "San Simón",
  "Ruta del Mejillón",
  "Moaña-Vigo",
  "Sálvora y Ons",
  "Grupos / eventos",
  "Otro",
] as const;

export const ORIGENES = [
  "web",
  "chat",
  "email",
  "whatsapp",
  "telefono",
  "manual",
  "otra",
] as const;

export const LOST_REASONS = [
  "Precio",
  "Fechas no disponibles",
  "Sin respuesta",
  "Eligió la competencia",
  "Canceló el viaje",
  "Grupo no confirmado",
  "Otro",
] as const;

export const OPEN_STATES: Estado[] = [
  "Nuevo",
  "Contactado",
  "Presupuesto",
  "Reserva confirmada",
];

export function statusTone(estado: string) {
  switch (estado) {
    case "Nuevo":
      return "bg-sky-50 text-sky-700 border-sky-200";
    case "Contactado":
      return "bg-indigo-50 text-indigo-700 border-indigo-200";
    case "Presupuesto":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "Reserva confirmada":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Cerrado":
      return "bg-teal-50 text-teal-700 border-teal-200";
    case "Perdido":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-slate-50 text-slate-700 border-slate-200";
  }
}

export function statusDot(estado: string) {
  switch (estado) {
    case "Nuevo":
      return "bg-sky-500";
    case "Contactado":
      return "bg-indigo-500";
    case "Presupuesto":
      return "bg-amber-500";
    case "Reserva confirmada":
      return "bg-emerald-500";
    case "Cerrado":
      return "bg-teal-500";
    case "Perdido":
      return "bg-rose-500";
    default:
      return "bg-slate-400";
  }
}

export function formatMoney(value: number | string | null | undefined) {
  const n = typeof value === "string" ? Number(value) : value;
  if (n == null || Number.isNaN(n)) return "—";
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(n);
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value.length <= 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("es-ES", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function relativeTime(value: string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value).getTime();
  if (Number.isNaN(d)) return "—";
  const diff = Date.now() - d;
  const min = Math.round(diff / 60000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const days = Math.round(h / 24);
  if (days < 30) return `hace ${days} d`;
  return formatDate(value);
}

export function initials(name: string | null | undefined) {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function normalize(value: string | null | undefined) {
  return (value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function toCsv(rows: Record<string, unknown>[], headers: { key: string; label: string }[]) {
  const escape = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = headers.map((h) => escape(h.label)).join(";");
  const body = rows.map((row) => headers.map((h) => escape(row[h.key])).join(";")).join("\n");
  return `\uFEFF${head}\n${body}`;
}

export function downloadFile(name: string, content: string, type = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function hoursSince(value: string | null | undefined) {
  if (!value) return 0;
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return 0;
  return (Date.now() - t) / 3600000;
}
