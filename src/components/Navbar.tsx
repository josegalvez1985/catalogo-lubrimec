import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Menu, Phone, Wrench, BookOpen, Home, Users, MessageSquare, ShoppingCart, ClipboardList } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { Sheet, SheetContent, SheetTitle, SheetDescription, SheetTrigger } from "@/components/ui/sheet";
import { WHATSAPP_NUMBER } from "@/lib/config";
import { TELEFONO } from "@/data/negocio";
import { useCart } from "@/hooks/useCart";
import lubrimecLogo from "@/assets/lubrimec-logo-sm.png";

const WA_URL = `https://wa.me/${WHATSAPP_NUMBER}`;
const TEL_URL = `tel:${TELEFONO.replace(/\s+/g, "")}`;
const WA_PATH =
  "M16.03 3C9.22 3 3.98 8.24 3.98 15.05c0 2.65.86 5.1 2.34 7.11L3 29l6.18-3.29c1.86 1.03 3.98 1.59 6.85 1.59 6.81 0 12.05-5.24 12.05-12.05S22.84 3 16.03 3zm6.87 18.22c-.26.73-1.49 1.39-2.07 1.47-.54.08-1.2.12-2.98-.44-2.57-.86-4.23-2.98-4.36-3.13-.13-.16-1.04-1.22-1.04-2.33 0-1.11.64-1.66.87-1.89.23-.23.5-.26.68-.26.17 0 .35 0 .5.01.16.01.38-.06.59.45.21.51.71 1.76.77 1.9.06.14.1.3.02.48-.08.18-.12.3-.24.46-.12.16-.26.36-.36.49-.12.16-.24.34-.1.57.14.23.62 1.02 1.33 1.65.92.82 1.69 1.2 2.01 1.34.32.14.51.12.7-.07.19-.19.83-.98 1.05-1.32.22-.34.43-.28.72-.17.29.11 1.83.86 2.14 1.01.31.15.52.23.6.36.08.13.08.76-.18 1.49z";

const FOCO =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background";

const navLinks = [
  {
    label: "Inicio",
    href: "/",
    icon: Home,
  },
  {
    label: "Catálogo",
    href: "/catalogo",
    icon: BookOpen,
    description: "Lubricantes, filtros, aceites y más",
  },
  {
    label: "Cotizador",
    href: "/cotizador",
    icon: Wrench,
    description: "Cotizá el aceite y los filtros de tu auto",
  },
  {
    label: "Mayorista",
    href: "/mayorista",
    icon: ClipboardList,
    description: "Armá tu pedido por volumen",
  },
  {
    label: "Contacto",
    href: "/contacto",
    icon: MessageSquare,
    description: "Escribinos, llamanos o visitanos",
  },
  {
    label: "Nosotros",
    href: "/nosotros",
    icon: Users,
    description: "Historia, misión y equipo",
  },
];

function CartLink({ onClick }: { onClick?: () => void }) {
  const { totalItems } = useCart();
  return (
    <Link
      to="/carrito"
      onClick={onClick}
      aria-label={`Carrito${totalItems > 0 ? ` (${totalItems})` : ""}`}
      className={`relative flex items-center justify-center size-11 rounded-lg text-foreground hover:bg-secondary/50 transition-colors ${FOCO}`}
    >
      <ShoppingCart className="w-5 h-5" />
      {totalItems > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 flex items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold tabular-nums">
          {totalItems > 99 ? "99+" : totalItems}
        </span>
      )}
    </Link>
  );
}

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Prevent body scroll when mobile menu is open
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const isActive = (href: string) =>
    href === "/" ? location.pathname === "/" : location.pathname.startsWith(href);

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-background/95 backdrop-blur-md border-b border-border shadow-lg shadow-black/20"
            : "bg-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link
              to="/"
              className="flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-lg"
              aria-label="Ir al inicio"
            >
              <img src={lubrimecLogo} alt="Lubrimec" className="w-9 h-9 object-contain" />
              <span
                // Oculto debajo de sm: con los 4 botones de 44px no entra en 360-375px.
                className="hidden sm:inline text-xl font-bold tracking-widest text-foreground"
                style={{ fontFamily: "'Poppins', sans-serif" }}
              >
                LUBRIMEC
              </span>
            </Link>

            {/* Desktop Nav */}
            <nav className="hidden lg:flex items-center gap-0.5" aria-label="Navegación principal">
              {navLinks.map((link) => {
                const active = isActive(link.href);
                return (
                  <Link
                    key={link.href}
                    to={link.href}
                    className={`relative px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                      active
                        ? "text-primary-text"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span className="relative z-10">{link.label}</span>
                    {active && (
                      <motion.div
                        layoutId="navbar-indicator"
                        className="absolute inset-0 bg-primary/10 rounded-lg border border-primary/20"
                        transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
                      />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Desktop Right Actions */}
            <div className="hidden lg:flex items-center gap-3">
              <ThemeToggle />
              <CartLink />
              <a
                href={WA_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 min-h-11 rounded-full bg-whatsapp hover:bg-whatsapp/90 text-whatsapp-foreground text-sm font-semibold transition-all shadow-md hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <svg viewBox="0 0 32 32" className="w-4 h-4" aria-hidden="true">
                  <path fill="currentColor" d="M16.03 3C9.22 3 3.98 8.24 3.98 15.05c0 2.65.86 5.1 2.34 7.11L3 29l6.18-3.29c1.86 1.03 3.98 1.59 6.85 1.59 6.81 0 12.05-5.24 12.05-12.05S22.84 3 16.03 3zm6.87 18.22c-.26.73-1.49 1.39-2.07 1.47-.54.08-1.2.12-2.98-.44-2.57-.86-4.23-2.98-4.36-3.13-.13-.16-1.04-1.22-1.04-2.33 0-1.11.64-1.66.87-1.89.23-.23.5-.26.68-.26.17 0 .35 0 .5.01.16.01.38-.06.59.45.21.51.71 1.76.77 1.9.06.14.1.3.02.48-.08.18-.12.3-.24.46-.12.16-.26.36-.36.49-.12.16-.24.34-.1.57.14.23.62 1.02 1.33 1.65.92.82 1.69 1.2 2.01 1.34.32.14.51.12.7-.07.19-.19.83-.98 1.05-1.32.22-.34.43-.28.72-.17.29.11 1.83.86 2.14 1.01.31.15.52.23.6.36.08.13.08.76-.18 1.49z" />
                </svg>
                WhatsApp
              </a>
            </div>

            {/* Mobile right actions */}
            <div className="lg:hidden flex items-center gap-1">
              <a
                href={WA_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Escribinos por WhatsApp"
                className={`flex items-center justify-center size-11 rounded-full bg-whatsapp hover:bg-whatsapp/90 text-whatsapp-foreground transition-colors ${FOCO}`}
              >
                <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
                  <path fill="currentColor" d={WA_PATH} />
                </svg>
              </a>
              <ThemeToggle />
              <CartLink />
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <button
                    aria-label="Abrir menú"
                    className={`flex items-center justify-center size-11 rounded-lg border border-border text-foreground hover:bg-secondary/50 transition-colors ${FOCO}`}
                  >
                    <Menu className="w-5 h-5" />
                  </button>
                </SheetTrigger>
                <SheetContent
                  side="right"
                  className="w-72 sm:max-w-72 p-0 flex flex-col gap-0 rounded-l-[2.5rem] overflow-hidden lg:hidden [&>button]:size-11 [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:right-3 [&>button]:top-3 [&>button]:opacity-100"
                >
                  <SheetTitle className="sr-only">Menú</SheetTitle>
                  <SheetDescription className="sr-only">Navegación principal del sitio</SheetDescription>
                  <div className="flex items-center px-5 py-4 border-b border-border">
                    <Link
                      to="/"
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-2 rounded-lg min-h-11 ${FOCO}`}
                      aria-label="Ir al inicio"
                    >
                      <img src={lubrimecLogo} alt="" className="w-8 h-8 object-contain" />
                      <span
                        className="text-lg font-bold tracking-widest text-foreground"
                        style={{ fontFamily: "'Poppins', sans-serif" }}
                      >
                        LUBRIMEC
                      </span>
                    </Link>
                  </div>

                  <nav className="flex-1 overflow-y-auto px-4 py-6 space-y-1" aria-label="Menú móvil">
                    {navLinks.map((link) => {
                      const active = isActive(link.href);
                      return (
                        <Link
                          key={link.href}
                          to={link.href}
                          aria-current={active ? "page" : undefined}
                          className={`flex items-start gap-3 px-4 py-3 min-h-11 rounded-xl transition-all ${FOCO} ${
                            active
                              ? "bg-primary/10 border border-primary/20 text-primary-text"
                              : "text-foreground hover:bg-secondary/50 border border-transparent"
                          }`}
                        >
                          <link.icon className="w-5 h-5 mt-0.5 shrink-0" />
                          <div>
                            <p className="font-semibold text-sm">{link.label}</p>
                            {link.description && (
                              <p className="text-xs text-muted-foreground mt-0.5">{link.description}</p>
                            )}
                          </div>
                        </Link>
                      );
                    })}
                  </nav>

                  <div className="px-4 py-5 border-t border-border space-y-3">
                    <a
                      href={WA_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex items-center justify-center gap-2 w-full min-h-11 rounded-xl bg-whatsapp hover:bg-whatsapp/90 text-whatsapp-foreground font-semibold text-sm transition-colors ${FOCO}`}
                    >
                      <svg viewBox="0 0 32 32" className="w-5 h-5" aria-hidden="true">
                        <path fill="currentColor" d={WA_PATH} />
                      </svg>
                      Chateá por WhatsApp
                    </a>
                    <a
                      href={TEL_URL}
                      className={`flex items-center justify-center gap-2 w-full min-h-11 rounded-xl bg-secondary/50 hover:bg-secondary text-foreground font-medium text-sm transition-colors border border-border ${FOCO}`}
                    >
                      <Phone className="w-4 h-4" />
                      {TELEFONO}
                    </a>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
