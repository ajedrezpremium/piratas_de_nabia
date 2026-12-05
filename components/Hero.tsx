import Image from "next/image";

const HERO_IMAGE = "/images/hero-rias-baixas.jpg";

export default function Hero() {
  return (
    <section className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#03111f]">
      {/* Fotografía de portada */}
      <Image
        src={HERO_IMAGE}
        alt="Vista aérea de las Islas Cíes y el azul Atlántico de las Rías Baixas"
        fill
        priority
        quality={95}
        sizes="100vw"
        className="animate-[heroZoom_26s_ease-in-out_infinite_alternate] object-cover object-center will-change-transform"
      />

      {/* Capa azul profunda + luz de mar */}
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(3,17,31,0.72)_0%,rgba(5,38,66,0.45)_38%,rgba(4,28,50,0.72)_72%,rgba(3,17,31,0.96)_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_28%,rgba(14,165,233,0.28)_0%,rgba(13,148,136,0.12)_38%,transparent_68%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_10%,rgba(56,189,248,0.22)_0%,transparent_55%)]" />
      <div className="absolute inset-0 shadow-[inset_0_0_180px_60px_rgba(3,17,31,0.65)]" />

      {/* Destello dorado del sol */}
      <div className="absolute top-0 right-0 h-full w-2/3 bg-[radial-gradient(ellipse_at_top_right,rgba(240,180,41,0.18)_0%,transparent_58%)]" />

      <div className="relative z-10 mx-auto max-w-5xl px-4 pt-24 pb-32 text-center">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-400/10 px-4 py-1.5 text-sm text-cyan-50/90 backdrop-blur-sm">
          <span className="h-2 w-2 animate-pulse rounded-full bg-teal-300" />
          Descuento activo: usa el código{" "}
          <span className="font-semibold text-gold-400">PIRATAS26</span>
        </div>

        <h1 className="text-5xl font-bold leading-[1.05] tracking-tight text-white drop-shadow-[0_4px_24px_rgba(2,20,40,0.55)] sm:text-6xl md:text-7xl">
          Vive las{" "}
          <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-teal-300 bg-clip-text text-transparent">
            Rías Baixas
          </span>
          <br />
          <span className="text-gold-400">¡desde el mar!</span>
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-cyan-50/80 drop-shadow-[0_2px_12px_rgba(2,20,40,0.5)]">
          Ruta del Mejillón, Islas Cíes, Isla de Ons, San Simón, Sálvora...
          Descubre el paraíso azul de las Rías Baixas con la flota más moderna
          de Galicia.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <a
            href="https://www.piratasdenabia.com/comprar-billetes/"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-gradient-to-r from-gold-400 to-gold-500 px-8 py-3.5 text-base font-bold text-navy-900 shadow-lg shadow-cyan-500/20 transition-all hover:-translate-y-0.5 hover:from-gold-400 hover:to-amber-500 hover:shadow-cyan-400/40"
          >
            Comprar billetes
          </a>
          <a
            href="https://www.piratasdenabia.com/horarios-y-tarifas/"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-cyan-200/30 bg-white/10 px-8 py-3.5 text-base font-medium text-white backdrop-blur-sm transition-colors hover:border-cyan-200/60 hover:bg-white/20"
          >
            Horarios y tarifas
          </a>
        </div>

        <div className="mt-16 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
          {[
            { label: "Mejores precios", icon: "💰" },
            { label: "Mejor atención", icon: "⭐" },
            { label: "Barcos modernos", icon: "🚢" },
            { label: "Guías propios", icon: "🧑‍✈️" },
            { label: "Catering propio", icon: "🍽️" },
            { label: "Actividades outdoor", icon: "🏞️" },
            { label: "Medio ambiente", icon: "🌿" },
          ].map((item) => (
            <div
              key={item.label}
              className="flex flex-col items-center gap-1.5 rounded-xl border border-cyan-100/10 bg-cyan-950/20 px-2 py-3 text-center backdrop-blur-sm transition-colors hover:border-cyan-200/25 hover:bg-cyan-900/25"
            >
              <span className="text-xl">{item.icon}</span>
              <span className="text-xs font-medium text-cyan-50/70">{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Transición al contenido con sabor a mar */}
      <div className="absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-ocean-50 via-ocean-50/60 to-transparent" />
      <svg
        className="absolute bottom-0 left-0 right-0 h-16 w-full text-ocean-50"
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          fill="currentColor"
          d="M0,48 C180,80 360,16 540,32 C720,48 900,80 1080,64 C1260,48 1350,32 1440,40 L1440,80 L0,80 Z"
        />
      </svg>
    </section>
  );
}
