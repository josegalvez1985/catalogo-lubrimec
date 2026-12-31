import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Wrench,
  ShieldCheck,
  Zap,
  MapPin,
  Phone,
  ChevronRight,
  Star,
  Droplets,
  Filter,
  Settings,
  ExternalLink,
  ClipboardList,
} from "lucide-react";
import lubrimecLogo from "@/assets/lubrimec-logo-sm.png";
import lubriautoLogo from "@/assets/lubriauto-logo-sm.png";
import { DIRECCION, MAPA_URL, TELEFONO } from "@/data/negocio";
import { DESCUENTO_MAYORISTA, DESCUENTO_PORCENTAJE, WHATSAPP_NUMBER } from "@/lib/config";

// Viscosidades comunes para el acceso rápido; el catálogo normaliza el texto del filtro.
const VISCOSIDADES_RAPIDAS = ["10W30", "15W40", "20W50", "5W30"];

const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] as const },
  }),
};

// Por el momento solo venta: sin cambio de aceite ni otros servicios de taller.
const PRODUCTOS = [
  {
    icon: Droplets,
    title: "Aceites",
    desc: "Aceites de motor y de caja: mineral, semisintético y sintético, para autos, motos y camiones.",
    color: "text-primary-text",
    bg: "bg-primary/10",
  },
  {
    icon: Filter,
    title: "Filtros",
    desc: "Filtros de aceite, aire, combustible y caja. Buscá los que lleva tu vehículo en el cotizador.",
    color: "text-foreground",
    bg: "bg-muted",
  },
  {
    icon: Settings,
    title: "Grasas y líquidos",
    desc: "Grasas, líquido de frenos, refrigerante y más productos para tu vehículo.",
    color: "text-success",
    bg: "bg-success/10",
  },
  {
    icon: ShieldCheck,
    title: "Marcas reconocidas",
    desc: "Productos originales de marcas de confianza, con precio y stock en línea.",
    color: "text-foreground",
    bg: "bg-secondary",
  },
];

const FEATURES = [
  { icon: Zap, label: "Precios en línea", sub: "Stock y descuentos al día" },
  { icon: Star, label: "Productos premium", sub: "Marcas reconocidas" },
  { icon: MapPin, label: "Ubicación estratégica", sub: DIRECCION },
  { icon: Phone, label: "Atención personalizada", sub: "WhatsApp disponible" },
];

export default function Home() {
  return (
    <div className="min-h-screen">
      {/* ===== HERO ===== */}
      <section className="relative flex items-center justify-center overflow-hidden pt-20 pb-6">
        <div className="relative z-10 max-w-7xl mx-auto px-4 text-center">
          {/* Logo badge */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0}
            className="flex justify-center mb-8"
          >
            <div className="relative inline-flex items-center justify-center">
              <div className="absolute h-28 w-28 rounded-[28px] bg-white/95 shadow-2xl shadow-black/30" />
              <img
                src={lubrimecLogo}
                alt="Lubrimec"
                className="relative z-10 w-24 h-24 object-contain"
              />
            </div>
          </motion.div>

          {/* Headline */}
          {/* El logo ya muestra el nombre: el h1 queda solo para lectores de pantalla y buscadores */}
          <h1 className="sr-only">Lubrimec, Lubricantes y filtros</h1>

          <motion.p
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={2}
            className="text-lg sm:text-xl md:text-2xl text-foreground/90 dark:text-white/85 font-light tracking-wide mb-3 dark:drop-shadow-[0_1px_8px_rgba(0,0,0,0.4)]"
          >
            Tu lubricentro de confianza en San Lorenzo
          </motion.p>

          <motion.p
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={3}
            className="text-base text-muted-foreground dark:text-white/75 max-w-xl mx-auto mb-6 dark:drop-shadow-[0_1px_6px_rgba(0,0,0,0.4)]"
          >
            Lubricantes, filtros, aceites, grasas y líquidos para autos, motos y camiones. Mirá precios y stock en línea y pedí por WhatsApp.
          </motion.p>

          <motion.p
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={4}
            className="mx-auto mb-8 w-fit rounded-2xl bg-promo px-6 py-3 text-promo-foreground shadow-lg"
          >
            <span className="block text-4xl sm:text-5xl font-extrabold leading-none">{DESCUENTO_PORCENTAJE}% OFF</span>
            <span className="mt-1 block text-sm sm:text-base font-semibold">en todos los productos</span>
          </motion.p>

          {/* CTA buttons */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={5}
            className="flex flex-col sm:flex-row gap-4 justify-center"
          >
            <Link
              to="/catalogo"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-2xl bg-primary text-primary-foreground font-bold text-base shadow-xl shadow-primary/25 hover:bg-primary/90 hover:shadow-primary/35 hover:scale-105 transition-all duration-200"
            >
              <BookOpen className="w-5 h-5" />
              Ver catálogo
              <ChevronRight className="w-4 h-4" />
            </Link>
            <Link
              to="/cotizador"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-2xl bg-foreground/5 dark:bg-white/10 backdrop-blur-sm border border-border dark:border-white/30 text-foreground dark:text-white font-bold text-base hover:bg-foreground/10 dark:hover:bg-white/20 hover:border-primary/50 hover:scale-105 transition-all duration-200"
            >
              <Wrench className="w-5 h-5" />
              Cotizá aceite y filtros
            </Link>
          </motion.div>
        </div>
      </section>

      {/* ===== ACCESOS RÁPIDOS ===== */}
      <section className="pt-2 pb-8 px-4">
        <div className="max-w-5xl mx-auto flex flex-col gap-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground mb-2">Buscá aceite por viscosidad</h2>
            <ul className="flex flex-wrap gap-2">
              {VISCOSIDADES_RAPIDAS.map((v) => (
                <li key={v}>
                  <Link
                    to={`/catalogo?viscosidad=${encodeURIComponent(v)}`}
                    className="inline-flex items-center justify-center min-h-11 px-4 rounded-full border border-border bg-card text-sm font-semibold text-foreground hover:border-primary/50 hover:bg-primary/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    {v}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <Link
            to="/mayorista"
            className="group flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-4 min-h-11 hover:border-primary/50 hover:bg-primary/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 shrink-0 rounded-xl bg-primary/10 flex items-center justify-center">
                <ClipboardList className="w-5 h-5 text-primary-text" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-foreground">Pedido mayorista</span>
                <span className="block text-xs text-muted-foreground">
                  Armá tu lista por volumen con{" "}
                  <span className="font-bold text-promo">{DESCUENTO_MAYORISTA}% de descuento</span>
                </span>
              </span>
            </span>
            <ChevronRight className="w-5 h-5 shrink-0 text-muted-foreground group-hover:text-foreground transition-colors" />
          </Link>
        </div>
      </section>

      {/* ===== FEATURES BAR ===== */}
      <section className="bg-card/60 border-y border-border py-8">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {FEATURES.map((f, i) => (
              <motion.div
                key={f.label}
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                custom={i}
                className="flex items-center gap-3"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <f.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{f.label}</p>
                  <p className="text-xs text-muted-foreground">{f.sub}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== PRODUCTOS ===== */}
      <section className="py-20 px-4">
        <div className="max-w-7xl mx-auto">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-center mb-14"
          >
            <p className="text-sm font-semibold text-primary-text uppercase tracking-widest mb-2">Nuestros productos</p>
            <h2 className="text-4xl md:text-5xl font-bold text-foreground" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
              TODO LO QUE TU AUTO NECESITA
            </h2>
            <p className="text-muted-foreground mt-3 max-w-xl mx-auto text-sm">
              Aceites, filtros, grasas y líquidos de marcas reconocidas, con precio y stock en línea.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {PRODUCTOS.map((s, i) => (
              <motion.div
                key={s.title}
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                custom={i}
                className="group bg-card border border-border rounded-2xl p-6 hover:border-primary/30 hover:shadow-lg hover:shadow-black/20 transition-all duration-300 hover:-translate-y-1"
              >
                <div className={`w-12 h-12 rounded-xl ${s.bg} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-200`}>
                  <s.icon className={`w-6 h-6 ${s.color}`} />
                </div>
                <h3 className="text-base font-bold text-foreground mb-2">{s.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== LUBRIAUTO LINK ===== */}
      <section className="pt-2 pb-8 px-4">
        <div className="max-w-5xl mx-auto">
          <motion.a
            href="https://josegalvez1985.github.io/lubriauto-your-auto-hub/"
            target="_blank"
            rel="noopener noreferrer"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="group flex flex-col sm:flex-row items-center gap-4 sm:gap-5 rounded-3xl bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border border-border p-5 sm:p-6 hover:border-primary/40 hover:shadow-lg transition-all duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <div className="relative shrink-0">
              <div className="absolute inset-0 rounded-3xl bg-white/95 shadow-xl shadow-black/20" />
              <img
                src={lubriautoLogo}
                alt="LubriAuto"
                className="relative z-10 w-20 h-20 object-contain p-2"
              />
            </div>
            <div className="flex-1 text-center sm:text-left">
              <p className="text-xs font-semibold text-primary-text uppercase tracking-widest mb-1">
                Nuestra app compañera
              </p>
              <h3 className="text-2xl md:text-3xl font-bold text-foreground mb-1.5 leading-tight" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
                TU VEHÍCULO, SIEMPRE<br className="hidden sm:block" /> EN BUENAS MANOS.
              </h3>
              <p className="text-sm text-muted-foreground max-w-xl mb-2.5">
                Llevá el control de los aceites, filtros y repuestos de tu auto en una sola app.
              </p>
              <div className="flex flex-wrap justify-center sm:justify-start gap-x-4 gap-y-1 text-xs font-medium text-foreground/80">
                {["Aceites y filtros", "Repuestos", "Kilometraje", "Historial seguro"].map((f, i) => (
                  <span key={f} className="flex items-center gap-1.5">
                    {i > 0 && <span className="text-muted-foreground" aria-hidden="true">·</span>}
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                    {f}
                  </span>
                ))}
              </div>
            </div>
            <span className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm min-h-11 shadow-lg shadow-primary/25 group-hover:bg-primary/90 transition-all group-hover:scale-105 shrink-0">
              Abrir LubriAuto
              <ExternalLink className="w-4 h-4" />
            </span>
          </motion.a>
        </div>
      </section>

      {/* ===== CTA SECTION ===== */}
      <section className="py-20 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Catalog CTA */}
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              custom={0}
              className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/20 via-primary/10 to-transparent border border-primary/20 p-8 flex flex-col justify-between min-h-[260px]"
            >
              <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-primary/10 blur-2xl" />
              <div>
                <div className="w-12 h-12 rounded-2xl bg-primary/20 flex items-center justify-center mb-4">
                  <BookOpen className="w-6 h-6 text-primary-text" />
                </div>
                <h3 className="text-2xl md:text-3xl font-bold text-foreground mb-2" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
                  CATÁLOGO DE PRODUCTOS
                </h3>
                <p className="text-sm text-muted-foreground max-w-xs">
                  Explorá nuestra amplia variedad de lubricantes, filtros, aceites y más. Filtrá por marca, viscosidad y categoría.
                </p>
              </div>
              <Link
                to="/catalogo"
                className="inline-flex items-center gap-2 mt-6 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-all hover:scale-105 self-start"
              >
                Explorar catálogo
                <ChevronRight className="w-4 h-4" />
              </Link>
            </motion.div>

            {/* Quoter CTA */}
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              custom={1}
              className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-success/20 via-success/10 to-transparent border border-success/30 p-8 flex flex-col justify-between min-h-[260px]"
            >
              <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-success/10 blur-2xl" />
              <div>
                <div className="w-12 h-12 rounded-2xl bg-success/20 flex items-center justify-center mb-4">
                  <Wrench className="w-6 h-6 text-success" />
                </div>
                <h3 className="text-2xl md:text-3xl font-bold text-foreground mb-2" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
                  COTIZADOR DE ACEITE Y FILTROS
                </h3>
                <p className="text-sm text-muted-foreground max-w-xs">
                  Elegí tu vehículo y calculá el costo del aceite y los filtros que lleva. Recibí tu cotización por WhatsApp.
                </p>
              </div>
              <Link
                to="/cotizador"
                className="inline-flex items-center gap-2 mt-6 px-6 py-3 rounded-xl bg-success text-success-foreground font-semibold text-sm min-h-11 hover:bg-success/90 transition-all hover:scale-105 self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                Cotizá ahora
                <ChevronRight className="w-4 h-4" />
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ===== LOCATION ===== */}
      <section className="py-16 px-4 bg-card/30 border-t border-border">
        <div className="max-w-7xl mx-auto">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="flex flex-col md:flex-row items-center justify-between gap-8"
          >
            <div>
              <p className="text-sm font-semibold text-primary-text uppercase tracking-widest mb-2">¿Dónde estamos?</p>
              <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-3" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
                ENCONTRANOS EN SAN LORENZO
              </h2>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-primary shrink-0" />
                  {DIRECCION}, Paraguay
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-primary shrink-0" />
                  {TELEFONO}
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <a
                href={MAPA_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-all hover:scale-105"
              >
                <MapPin className="w-4 h-4" />
                Ver en Google Maps
              </a>
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-whatsapp text-whatsapp-foreground font-semibold text-sm min-h-11 hover:bg-whatsapp/90 transition-all hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <svg viewBox="0 0 32 32" className="w-4 h-4" aria-hidden="true">
                  <path fill="currentColor" d="M16.03 3C9.22 3 3.98 8.24 3.98 15.05c0 2.65.86 5.1 2.34 7.11L3 29l6.18-3.29c1.86 1.03 3.98 1.59 6.85 1.59 6.81 0 12.05-5.24 12.05-12.05S22.84 3 16.03 3zm6.87 18.22c-.26.73-1.49 1.39-2.07 1.47-.54.08-1.2.12-2.98-.44-2.57-.86-4.23-2.98-4.36-3.13-.13-.16-1.04-1.22-1.04-2.33 0-1.11.64-1.66.87-1.89.23-.23.5-.26.68-.26.17 0 .35 0 .5.01.16.01.38-.06.59.45.21.51.71 1.76.77 1.9.06.14.1.3.02.48-.08.18-.12.3-.24.46-.12.16-.26.36-.36.49-.12.16-.24.34-.1.57.14.23.62 1.02 1.33 1.65.92.82 1.69 1.2 2.01 1.34.32.14.51.12.7-.07.19-.19.83-.98 1.05-1.32.22-.34.43-.28.72-.17.29.11 1.83.86 2.14 1.01.31.15.52.23.6.36.08.13.08.76-.18 1.49z" />
                </svg>
                Escribinos
              </a>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
