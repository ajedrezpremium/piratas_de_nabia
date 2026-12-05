"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setError("No hemos podido entrar. Revisa el email y la contraseña.");
      setLoading(false);
      return;
    }

    router.replace(next);
    router.refresh();
  }

  async function handleMagicLink() {
    if (!email.trim()) {
      setError("Escribe primero tu email.");
      return;
    }
    setError(null);
    setInfo(null);
    setLoading(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo:
          typeof window !== "undefined"
            ? `${window.location.origin}${next}`
            : undefined,
      },
    });

    setLoading(false);
    if (error) {
      setError("No se pudo enviar el enlace. Inténtalo de nuevo.");
      return;
    }
    setInfo("Te hemos enviado un enlace de acceso al correo. Revisa tu bandeja.");
  }

  return (
    <div className="w-full max-w-md">
      <div className="mb-8 text-center">
        <Link href="/" className="inline-flex items-center gap-2">
          <span className="text-3xl">⛵</span>
          <span className="text-2xl font-bold text-white">
            Piratas de <span className="text-gold-400">Nabia</span>
          </span>
        </Link>
        <h1 className="mt-6 text-2xl font-bold text-white">Acceso al CRM</h1>
        <p className="mt-2 text-sm text-cyan-100/60">
          Panel privado del grupo. Solo usuarios autorizados.
        </p>
      </div>

      <form
        onSubmit={handlePasswordLogin}
        className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-md"
      >
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-cyan-100/60"
          >
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@empresa.com"
            className="w-full rounded-xl border border-white/15 bg-navy-900/60 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-cyan-300/60 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-cyan-100/60"
          >
            Contraseña
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-xl border border-white/15 bg-navy-900/60 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-cyan-300/60 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
          />
        </div>

        {error && (
          <p className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </p>
        )}
        {info && (
          <p className="rounded-lg border border-teal-400/30 bg-teal-500/10 px-3 py-2 text-sm text-teal-100">
            {info}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-gradient-to-r from-gold-400 to-gold-500 px-4 py-3 text-sm font-bold text-navy-900 transition-all hover:from-gold-400 hover:to-amber-500 disabled:opacity-60"
        >
          {loading ? "Entrando…" : "Entrar"}
        </button>

        <button
          type="button"
          onClick={handleMagicLink}
          disabled={loading}
          className="w-full rounded-xl border border-white/15 px-4 py-3 text-sm font-medium text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-60"
        >
          Enviarme un enlace de acceso
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-white/30">
        <Link href="/" className="underline underline-offset-2 hover:text-white/60">
          ← Volver a la web
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#03111f] px-4 py-12">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(14,165,233,0.28)_0%,transparent_55%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_90%,rgba(20,184,166,0.18)_0%,transparent_50%)]" />
      <div className="relative z-10 flex w-full justify-center">
        <Suspense fallback={<div className="text-white/60">Cargando…</div>}>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
