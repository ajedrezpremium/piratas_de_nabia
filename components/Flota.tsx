import Image from "next/image";

const EQUIPO_URL = "https://www.piratasdenabia.com/empresa/";

const equipo = [
  { nombre: "Susi", rol: "Gerente", foto: "/images/equipo/susi.jpg" },
  { nombre: "Patri", rol: "Dpto. Ventas", foto: "/images/equipo/patri.jpg" },
  { nombre: "Andrea", rol: "Dpto. Reservas", foto: "/images/equipo/andrea.jpg" },
  { nombre: "Liah", rol: "Atención al cliente", foto: "/images/equipo/liah.jpg" },
  { nombre: "Laura", rol: "Dpto. Comunicación", foto: "/images/equipo/laura-comunicacion.jpg" },
  { nombre: "Paulino", rol: "Dpto. Comercial", foto: "/images/equipo/paulino.jpg" },
  { nombre: "Mar", rol: "Dpto. Calidad", foto: "/images/equipo/mar.jpg" },
  { nombre: "Lorena", rol: "Dpto. RRHH", foto: "/images/equipo/lorena.jpg" },
  { nombre: "Alberto", rol: "Administración", foto: "/images/equipo/alberto.jpg" },
  { nombre: "Paula", rol: "Administración", foto: "/images/equipo/paula.jpg" },
  { nombre: "Tonibel", rol: "Dpto. Compras", foto: "/images/equipo/tonibel.jpg" },
  { nombre: "Cristina", rol: "Dpto. Eventos", foto: "/images/equipo/cristina.jpg" },
  { nombre: "Mónica", rol: "Patrona", foto: "/images/equipo/monica.jpg" },
  { nombre: "Manolito", rol: "Patrón", foto: "/images/equipo/manolito.jpg" },
  { nombre: "Martín", rol: "Patrón", foto: "/images/equipo/martin.jpg" },
  { nombre: "Samuel", rol: "Patrón", foto: "/images/equipo/samuel.jpg" },
  { nombre: "Óscar", rol: "Patrón", foto: "/images/equipo/oscar.jpg" },
  { nombre: "Suso", rol: "Patrón", foto: "/images/equipo/suso.jpg" },
  { nombre: "Daniel", rol: "Patrón", foto: "/images/equipo/daniel.jpg" },
  { nombre: "Laura", rol: "Mecánica", foto: "/images/equipo/laura-mecanica.jpg" },
  { nombre: "Juanca", rol: "Mecánico", foto: "/images/equipo/juanca.jpg" },
  { nombre: "Anabel", rol: "Guía", foto: "/images/equipo/anabel.jpg" },
  { nombre: "Anna", rol: "Guía", foto: "/images/equipo/anna.jpg" },
];

export default function Flota() {
  return (
    <section className="bg-navy-900 px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-12 text-center">
          <h2 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            ¿Por qué viajar con{" "}
            <span className="text-gold-400">Piratas de Nabia</span>?
          </h2>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { titulo: "Barcos modernos", desc: "La flota más moderna de las Rías Baixas. Comodidad y seguridad a bordo." },
            { titulo: "Desde 1998", desc: "Más de 25 años transportando viajeros. El mejor barco a Islas Cíes." },
            { titulo: "Especialistas", desc: "Expertos en el Parque Nacional das Illas Atlánticas de Galicia." },
            { titulo: "Calidad turística", desc: "Comprometidos con la satisfacción de nuestros clientes." },
          ].map((item) => (
            <div
              key={item.titulo}
              className="rounded-xl border border-white/10 bg-white/[0.03] p-6 transition-all hover:border-gold-500/30 hover:bg-white/[0.06]"
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-gold-500/10 text-lg text-gold-400">
                ✓
              </div>
              <h3 className="text-lg font-bold text-white">{item.titulo}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/50">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-20">
          <div className="mb-10 text-center">
            <h3 className="text-2xl font-bold text-white sm:text-3xl">
              Un gran equipo a tu disposición
            </h3>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-white/50">
              Personas reales, atención real. Tripulación, personal de tierra y
              guías de Piratas de Nabia, tal y como los encontrarás en la web
              oficial.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-x-4 gap-y-8 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {equipo.map((p) => (
              <a
                key={`${p.nombre}-${p.rol}`}
                href={EQUIPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                title={`${p.nombre} — ${p.rol} · Ver equipo en piratasdenabia.com`}
                className="group flex flex-col items-center text-center"
              >
                <span className="relative mb-3 block h-20 w-20 overflow-hidden rounded-full ring-2 ring-white/10 transition-all group-hover:ring-gold-400/60">
                  <Image
                    src={p.foto}
                    alt={`${p.nombre}, ${p.rol} de Piratas de Nabia`}
                    width={200}
                    height={200}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </span>
                <p className="text-sm font-semibold text-white group-hover:text-gold-400">
                  {p.nombre}
                </p>
                <p className="text-[11px] leading-tight text-white/50">{p.rol}</p>
              </a>
            ))}
          </div>

          <div className="mt-10 text-center">
            <a
              href={EQUIPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-medium text-white/80 transition-colors hover:border-gold-400/50 hover:text-gold-400"
            >
              Ver equipo completo en piratasdenabia.com
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
