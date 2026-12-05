"use client";

import { useState } from "react";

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
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-navy-900 placeholder:text-slate-400 focus:border-ocean-500 focus:outline-none focus:ring-2 focus:ring-ocean-500/20";

export default function LeadForm() {
  const [form, setForm] = useState({
    nombre: "",
    email: "",
    telefono: "",
    ruta_interes: "",
    fecha_deseada: "",
    personas: "",
    mensaje: "",
  });
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!accepted) {
      setError("Acepta la política de privacidad para continuar.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, idioma: "es" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error");
      setSent(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo enviar. Llámanos al 986 320 048."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      id="presupuesto"
      className="relative overflow-hidden bg-ocean-50 px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(14,165,233,0.12)_0%,transparent_55%)]" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ocean-600">
            Presupuesto sin compromiso
          </p>
          <h2 className="mt-3 text-3xl font-bold leading-tight text-navy-900 sm:text-4xl">
            Cuéntanos tu plan y te preparamos la{" "}
            <span className="text-ocean-600">mejor travesía</span>
          </h2>
          <p className="mt-4 max-w-lg text-slate-600">
            Grupos, colegios, empresas, bodas o una escapada en familia.
            Respondemos en menos de 24h con propuesta y disponibilidad.
          </p>
          <ul className="mt-6 space-y-2 text-sm text-slate-600">
            <li className="flex items-center gap-2">
              <span className="text-teal-500">✓</span> Atención personal en
              español, inglés y portugués
            </li>
            <li className="flex items-center gap-2">
              <span className="text-teal-500">✓</span> Catering, dinamización y
              rutas a medida
            </li>
            <li className="flex items-center gap-2">
              <span className="text-teal-500">✓</span> Flota moderna y
              autorizaciones gestionadas
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-ocean-500/5 sm:p-8">
          {sent ? (
            <div className="py-10 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-100 text-2xl">
                ✓
              </div>
              <h3 className="mt-4 text-xl font-bold text-navy-900">
                ¡Solicitud recibida!
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Te contactamos en menos de 24h. Si es urgente, llámanos al{" "}
                <a
                  href="tel:+34986320048"
                  className="font-semibold text-ocean-600"
                >
                  986 320 048
                </a>
                .
              </p>
              <button
                onClick={() => {
                  setSent(false);
                  setForm({
                    nombre: "",
                    email: "",
                    telefono: "",
                    ruta_interes: "",
                    fecha_deseada: "",
                    personas: "",
                    mensaje: "",
                  });
                  setAccepted(false);
                }}
                className="mt-6 text-sm font-medium text-ocean-600 hover:underline"
              >
                Enviar otra solicitud
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  className={inputCls}
                  placeholder="Nombre y apellidos *"
                  value={form.nombre}
                  onChange={(e) =>
                    setForm({ ...form, nombre: e.target.value })
                  }
                />
                <input
                  type="email"
                  className={inputCls}
                  placeholder="Email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  className={inputCls}
                  placeholder="Teléfono"
                  value={form.telefono}
                  onChange={(e) =>
                    setForm({ ...form, telefono: e.target.value })
                  }
                />
                <select
                  className={inputCls}
                  value={form.ruta_interes}
                  onChange={(e) =>
                    setForm({ ...form, ruta_interes: e.target.value })
                  }
                >
                  <option value="">Ruta de interés…</option>
                  {RUTAS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="date"
                  className={inputCls}
                  value={form.fecha_deseada}
                  onChange={(e) =>
                    setForm({ ...form, fecha_deseada: e.target.value })
                  }
                />
                <input
                  type="number"
                  min="1"
                  className={inputCls}
                  placeholder="Nº de personas"
                  value={form.personas}
                  onChange={(e) =>
                    setForm({ ...form, personas: e.target.value })
                  }
                />
              </div>
              <textarea
                rows={3}
                className={inputCls}
                placeholder="Cuéntanos qué necesitas (opcional)"
                value={form.mensaje}
                onChange={(e) => setForm({ ...form, mensaje: e.target.value })}
              />

              <label className="flex items-start gap-2 text-xs text-slate-500">
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-ocean-600 focus:ring-ocean-500"
                />
                <span>
                  Acepto la política de privacidad y el tratamiento de mis datos
                  para gestionar esta solicitud.
                </span>
              </label>

              {error && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-gradient-to-r from-ocean-500 to-teal-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-ocean-500/20 transition-all hover:from-ocean-600 hover:to-teal-600 disabled:opacity-60"
              >
                {loading ? "Enviando…" : "Pedir presupuesto"}
              </button>
              <p className="text-center text-[11px] text-slate-400">
                Respuesta en menos de 24h · Sin compromiso
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
