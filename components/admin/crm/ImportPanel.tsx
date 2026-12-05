"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { normalize } from "@/lib/crm";
import type { Company, Lead } from "@/lib/crm-types";

interface Props {
  companies: Company[];
  leads: Lead[];
  companyFilter: string;
  canWrite: boolean;
  onImported: () => Promise<void> | void;
  onToast: (message: string, tone?: "ok" | "error") => void;
}

const FIELDS = [
  { key: "nombre", label: "Nombre", required: true },
  { key: "email", label: "Email", required: false },
  { key: "telefono", label: "Teléfono", required: false },
  { key: "ruta", label: "Ruta", required: false },
  { key: "fecha", label: "Fecha deseada", required: false },
  { key: "personas", label: "Personas", required: false },
  { key: "mensaje", label: "Mensaje / notas", required: false },
] as const;

type FieldKey = (typeof FIELDS)[number]["key"];

function parseCsv(text: string): { headers: string[]; rows: string[][] } {
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const firstLine = clean.split("\n")[0] ?? "";
  const delimiter =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < clean.length; i += 1) {
    const char = clean[i];
    if (quoted) {
      if (char === '"' && clean[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (char === "\n") {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);

  const headers = rows.shift() ?? [];
  return { headers, rows };
}

function guess(headers: string[], key: FieldKey) {
  const patterns: Record<FieldKey, RegExp> = {
    nombre: /nombre|name|cliente|contacto/i,
    email: /email|correo|mail/i,
    telefono: /telefono|tel|phone|movil|móvil/i,
    ruta: /ruta|tour|viaje|excursion|excursión|producto/i,
    fecha: /fecha|date|dia|día/i,
    personas: /personas|pax|grupo|tamaño|tamano/i,
    mensaje: /mensaje|nota|comentario|observ/i,
  };
  return headers.findIndex((h) => patterns[key].test(h));
}

function toIsoDate(value: string) {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  const m = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (m) {
    const year = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${year}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}

export default function ImportPanel({
  companies,
  leads,
  companyFilter,
  canWrite,
  onImported,
  onToast,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [companyId, setCompanyId] = useState(
    companyFilter !== "all" ? companyFilter : companies[0]?.id ?? ""
  );
  const [raw, setRaw] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<FieldKey, string>>({
    nombre: "",
    email: "",
    telefono: "",
    ruta: "",
    fecha: "",
    personas: "",
    mensaje: "",
  });
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ ok: number; skipped: number; errors: number } | null>(null);

  const existing = useMemo(() => {
    const emails = new Set<string>();
    const phones = new Set<string>();
    for (const l of leads) {
      if (l.email) emails.add(normalize(l.email));
      const p = (l.telefono ?? "").replace(/[^\d]/g, "");
      if (p.length >= 6) phones.add(p);
    }
    return { emails, phones };
  }, [leads]);

  function analyze() {
    const parsed = parseCsv(raw);
    if (parsed.headers.length === 0) {
      onToast("Pega primero un CSV con cabecera.", "error");
      return;
    }
    setHeaders(parsed.headers);
    setRows(parsed.rows);
    const next = { ...mapping };
    for (const field of FIELDS) {
      const index = guess(parsed.headers, field.key);
      next[field.key] = index >= 0 ? String(index) : "";
    }
    setMapping(next);
    setResult(null);
    onToast(`${parsed.rows.length} filas detectadas. Revisa el mapeo.`);
  }

  function valueAt(row: string[], key: FieldKey) {
    const index = Number(mapping[key]);
    if (mapping[key] === "" || Number.isNaN(index)) return "";
    return row[index] ?? "";
  }

  async function importRows() {
    if (!canWrite) {
      onToast("Tu perfil es de solo lectura.", "error");
      return;
    }
    if (!companyId) {
      onToast("Selecciona la empresa de destino.", "error");
      return;
    }
    if (!mapping.nombre) {
      onToast("Mapea al menos la columna de nombre.", "error");
      return;
    }

    setImporting(true);
    let ok = 0;
    let skipped = 0;
    let errors = 0;

    for (const row of rows) {
      const nombre = valueAt(row, "nombre").trim();
      const email = valueAt(row, "email").trim();
      const telefono = valueAt(row, "telefono").trim();
      if (!nombre && !email) {
        skipped += 1;
        continue;
      }

      const emailKey = normalize(email);
      const phoneKey = telefono.replace(/[^\d]/g, "");
      if (
        skipDuplicates &&
        ((emailKey && existing.emails.has(emailKey)) ||
          (phoneKey.length >= 6 && existing.phones.has(phoneKey)))
      ) {
        skipped += 1;
        continue;
      }

      const personasRaw = valueAt(row, "personas");
      const personas = Number(personasRaw.replace(/[^\d]/g, "")) || null;

      const { error } = await supabase.from("leads").insert({
        company_id: companyId,
        nombre: nombre || null,
        email: email || null,
        telefono: telefono || null,
        ruta_interes: valueAt(row, "ruta") || null,
        fecha_deseada: toIsoDate(valueAt(row, "fecha")),
        personas,
        mensaje: valueAt(row, "mensaje") || null,
        origen: "import",
        estado: "Nuevo",
      });

      if (error) {
        errors += 1;
      } else {
        ok += 1;
        if (emailKey) existing.emails.add(emailKey);
        if (phoneKey.length >= 6) existing.phones.add(phoneKey);
      }
    }

    setImporting(false);
    setResult({ ok, skipped, errors });
    onToast(`Importación terminada: ${ok} creados, ${skipped} omitidos, ${errors} errores.`);
    await onImported();
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-bold text-navy-900">Importar contactos y leads</h2>
        <p className="text-xs text-slate-500">
          Pega un CSV exportado de Excel, Google Contacts o tu base anterior. Detectamos
          duplicados por email y teléfono antes de crear nada.
        </p>
      </div>

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-500">
          Empresa de destino
          <select
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
          >
            <option value="">Selecciona…</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className="flex items-end gap-2 pb-2 text-xs font-semibold text-slate-600">
          <input
            type="checkbox"
            checked={skipDuplicates}
            onChange={(e) => setSkipDuplicates(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300"
          />
          Omitir duplicados por email o teléfono
        </label>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <label className="text-xs font-semibold text-slate-500">
          Pega el CSV (con cabecera)
          <textarea
            rows={7}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder={"nombre;email;telefono;ruta;fecha;personas\nMaría López;maria@ejemplo.com;+34 600 111 222;Islas Cíes;2026-07-14;4"}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
          />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={analyze}
            className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
          >
            Analizar CSV
          </button>
          {rows.length > 0 && (
            <span className="self-center text-xs text-slate-500">
              {rows.length} filas · {headers.length} columnas
            </span>
          )}
        </div>
      </div>

      {headers.length > 0 && (
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              Mapeo de columnas
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FIELDS.map((field) => (
                <label key={field.key} className="text-xs font-semibold text-slate-500">
                  {field.label}
                  {field.required ? " *" : ""}
                  <select
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    value={mapping[field.key]}
                    onChange={(e) => setMapping({ ...mapping, [field.key]: e.target.value })}
                  >
                    <option value="">— Sin mapear —</option>
                    {headers.map((h, index) => (
                      <option key={`${h}-${index}`} value={index}>
                        {h || `Columna ${index + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-2 text-xs font-semibold text-slate-500">
              Vista previa (5 primeras filas)
            </div>
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400">
                  {FIELDS.map((f) => (
                    <th key={f.key} className="px-3 py-2 font-semibold">{f.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.slice(0, 5).map((row, index) => (
                  <tr key={index} className="text-slate-600">
                    {FIELDS.map((f) => (
                      <td key={f.key} className="max-w-[180px] truncate px-3 py-2">
                        {valueAt(row, f.key) || "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void importRows()}
              disabled={importing || !canWrite}
              className="rounded-lg bg-gold-500 px-5 py-2.5 text-sm font-bold text-navy-900 hover:bg-gold-400 disabled:opacity-60"
            >
              {importing ? "Importando…" : `Importar ${rows.length} filas`}
            </button>
            {result && (
              <span className="text-xs text-slate-600">
                ✅ {result.ok} creados · ⏭ {result.skipped} omitidos · ⚠️ {result.errors} errores
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
