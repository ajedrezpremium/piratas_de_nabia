"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface Attachment {
  id: string;
  file_name: string;
  storage_path: string;
  mime_type: string | null;
  size_bytes: number | null;
  created_at: string;
}

function humanSize(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Attachments({
  companyId,
  entityType,
  entityId,
  canWrite,
}: {
  companyId: string | null;
  entityType: "lead" | "contact" | "task" | "quote";
  entityId: string;
  canWrite: boolean;
}) {
  const supabase = createClient();
  const [items, setItems] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("crm_attachments")
      .select("id, file_name, storage_path, mime_type, size_bytes, created_at")
      .eq("entity_type", entityType)
      .eq("entity_id", entityId)
      .order("created_at", { ascending: false });
    setItems((data as Attachment[]) ?? []);
  }, [entityId, entityType, supabase]);

  useEffect(() => {
    void load();
  }, [load]);

  async function upload(file: File) {
    if (!companyId) return;
    setBusy(true);
    setError(null);
    try {
      const safe = file.name.replace(/[^\w.\-]+/g, "_");
      const path = `${companyId}/${entityType}/${entityId}/${Date.now()}-${safe}`;
      const { error: upErr } = await supabase.storage.from("crm-files").upload(path, file, {
        cacheControl: "3600",
        upsert: false,
      });
      if (upErr) throw upErr;

      const { error: dbErr } = await supabase.from("crm_attachments").insert({
        company_id: companyId,
        entity_type: entityType,
        entity_id: entityId,
        file_name: file.name,
        storage_path: path,
        mime_type: file.type || null,
        size_bytes: file.size,
      });
      if (dbErr) throw dbErr;
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir el archivo.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function open(item: Attachment) {
    const { data, error: signErr } = await supabase.storage
      .from("crm-files")
      .createSignedUrl(item.storage_path, 3600);
    if (signErr || !data?.signedUrl) {
      setError("No se pudo abrir el archivo.");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function remove(item: Attachment) {
    setBusy(true);
    await supabase.storage.from("crm-files").remove([item.storage_path]);
    await supabase.from("crm_attachments").delete().eq("id", item.id);
    await load();
    setBusy(false);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Adjuntos
        </h4>
        {canWrite && (
          <>
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void upload(f);
              }}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:border-navy-900 hover:text-navy-900 disabled:opacity-50"
            >
              {busy ? "Subiendo…" : "+ Añadir"}
            </button>
          </>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-400">Sin archivos. Autorizaciones, listados o facturas.</p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
            >
              <span className="text-sm">📎</span>
              <button
                type="button"
                onClick={() => void open(item)}
                className="min-w-0 flex-1 truncate text-left text-xs font-medium text-navy-900 hover:underline"
                title={item.file_name}
              >
                {item.file_name}
              </button>
              <span className="shrink-0 text-[10px] text-slate-400">
                {humanSize(item.size_bytes)}
              </span>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => void remove(item)}
                  className="shrink-0 text-[10px] font-semibold text-rose-500 hover:text-rose-700"
                  aria-label={`Eliminar ${item.file_name}`}
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {error && <p className="text-[11px] text-rose-600">{error}</p>}
    </div>
  );
}
