"use client";
import { useState } from "react";
import Link from "next/link";
import DarkModeToggle from "@/components/DarkModeToggle";

const navLinks = [
  { label: "Islas Cíes", href: "https://www.piratasdenabia.com/islas-cies" },
  { label: "Isla de Ons", href: "https://www.piratasdenabia.com/isla-de-ons" },
  { label: "San Simón", href: "https://www.piratasdenabia.com/isla-de-san-simon" },
  { label: "Ruta del Mejillón", href: "https://www.piratasdenabia.com/ruta-del-mejillon" },
  { label: "Moaña-Vigo", href: "https://www.piratasdenabia.com/linea-regular-moana-vigo" },
  { label: "Grupos", href: "https://www.piratasdenabia.com/grupos" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-navy-900/90 backdrop-blur-md border-b border-white/10">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-1">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-2xl">⛵</span>
            <span className="text-xl font-bold tracking-tight text-white">
              Piratas de <span className="text-gold-400">Nabia</span>
            </span>
          </Link>

          <Link
            href="/login"
            aria-label="ADMIN — Acceso al CRM"
            title="ADMIN"
            className="group relative ml-1 flex h-8 w-8 items-center justify-center rounded-lg border border-gold-400/25 bg-white/5 text-gold-400/80 transition-all hover:border-gold-400/70 hover:bg-gold-400/10 hover:text-gold-400"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v5.2c0 4.4-2.9 7.4-7 8.8-4.1-1.4-7-4.4-7-8.8V6l7-3z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9.5a2.2 2.2 0 100 4.4 2.2 2.2 0 000-4.4z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 13.9V16" />
            </svg>
            <span className="pointer-events-none absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-navy-900 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-gold-400 opacity-0 shadow-lg ring-1 ring-gold-400/30 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              ADMIN
            </span>
          </Link>
        </div>

        <div className="hidden items-center gap-6 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="text-sm text-white/80 transition-colors hover:text-gold-400"
            >
              {link.label}
            </Link>
          ))}
          <a
            href="https://www.piratasdenabia.com/comprar-billetes/"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-gold-500 px-5 py-2 text-sm font-semibold text-navy-900 transition-colors hover:bg-gold-400"
          >
            Comprar billetes
          </a>
        </div>

        <DarkModeToggle />

        <button
          onClick={() => setOpen(!open)}
          className="text-white md:hidden"
          aria-label="Menú"
        >
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={open ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
          </svg>
        </button>
      </div>

      {open && (
        <div className="border-t border-white/10 bg-navy-800 px-4 pb-4 md:hidden">
          {navLinks.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="block py-2 text-sm text-white/80"
              onClick={() => setOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <a
            href="https://www.piratasdenabia.com/comprar-billetes/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block rounded-full bg-gold-500 px-5 py-2 text-sm font-semibold text-navy-900"
          >
            Comprar billetes
          </a>
        </div>
      )}
    </nav>
  );
}
