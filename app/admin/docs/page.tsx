import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DocsViewer, { type Doc } from "@/components/admin/DocsViewer";

export const dynamic = "force-dynamic";

const DOCS: Doc[] = [
  {
    id: "informe",
    tag: "Informe Ejecutivo",
    title: "Informe Ejecutivo · Auditoría Web 360 + Agentes IA",
    file: "/docs/informe-ejecutivo-chess-ai-piratas-de-nabia.pdf",
    pages: 10,
    size: "2,9 MB",
    description:
      "Auditoría técnica de la web, diagnóstico de fugas de conversión, propuesta Web 360 + cinco agentes y plan de 90 días.",
  },
  {
    id: "cuestionario",
    tag: "Cuestionario PYME",
    title: "Cuestionario PYME · 20 preguntas para el diagnóstico",
    file: "/docs/cuestionario-pyme-piratas-de-nabia.pdf",
    pages: 4,
    size: "137 KB",
    description:
      "Bloques de empresa, día a día, comercial, marketing, datos/IA y objetivos 2027. Listo para imprimir o rellenar en la demo.",
  },
];

export default async function DocsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/admin/docs");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-600">
          Chess AI Agency
        </p>
        <h1 className="mt-1 text-2xl font-bold text-navy-900">Documentación</h1>
        <p className="mt-1 text-sm text-slate-500">
          Lee o descarga los entregables del proyecto. Siempre en su última versión.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {DOCS.map((doc) => (
          <article
            key={doc.id}
            className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-900 text-gold-400">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 3h7l4 4v14a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 3v4h4M9 13h6M9 17h4" />
                </svg>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                PDF · {doc.pages} pág.
              </span>
            </div>

            <h2 className="text-sm font-bold leading-snug text-navy-900">{doc.title}</h2>
            <p className="mt-2 flex-1 text-xs leading-relaxed text-slate-500">{doc.description}</p>

            <div className="mt-4 flex items-center gap-2">
              <a
                href={doc.file}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-800"
              >
                Leer
              </a>
              <a
                href={doc.file}
                download
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-navy-900 hover:text-navy-900"
              >
                Descargar
              </a>
              <span className="ml-auto text-[11px] text-slate-400">{doc.size}</span>
            </div>
          </article>
        ))}
      </div>

      <div>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">
          Lectura en el panel
        </h2>
        <DocsViewer docs={DOCS} />
      </div>
    </div>
  );
}
