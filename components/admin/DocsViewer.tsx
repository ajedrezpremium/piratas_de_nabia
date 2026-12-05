"use client";

import { useState } from "react";

export interface Doc {
  id: string;
  title: string;
  file: string;
  pages: number;
  size: string;
  description: string;
  tag: string;
}

export default function DocsViewer({ docs }: { docs: Doc[] }) {
  const [activeId, setActiveId] = useState(docs[0]?.id ?? "");
  const active = docs.find((d) => d.id === activeId) ?? docs[0];

  if (!active) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {docs.map((doc) => {
          const isActive = doc.id === active.id;
          return (
            <button
              key={doc.id}
              type="button"
              onClick={() => setActiveId(doc.id)}
              aria-pressed={isActive}
              className={`rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                isActive
                  ? "border-navy-900 bg-navy-900 text-white"
                  : "border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:text-navy-900"
              }`}
            >
              {doc.tag}
            </button>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-navy-900">{active.title}</p>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">
              {active.pages} páginas · PDF · {active.size}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={active.file}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-navy-900 hover:text-navy-900"
            >
              Abrir en pestaña
            </a>
            <a
              href={active.file}
              download
              className="rounded-lg bg-gold-500 px-3 py-1.5 text-xs font-bold text-navy-900 transition-colors hover:bg-gold-400"
            >
              Descargar PDF
            </a>
          </div>
        </div>

        <iframe
          key={active.id}
          src={`${active.file}#view=FitH`}
          title={active.title}
          className="h-[70vh] min-h-[420px] w-full bg-slate-50"
        />
      </div>

      <p className="text-[11px] text-slate-400">
        Si el visor no carga en tu navegador, usa “Abrir en pestaña” o “Descargar PDF”.
      </p>
    </div>
  );
}
