import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SeoMeta from "@/components/SeoMeta";
import { Asistente } from "@/components/Asistente";
import { ASISTENTE_HABILITADO } from "@/lib/config";
import heroBanner from "@/assets/hero-banner.jpg";
import Home from "./pages/Home";
import Nosotros from "./pages/Nosotros";
import Catalogo from "./pages/Catalogo";
import Cotizador from "./pages/Cotizador";
import Contacto from "./pages/Contacto";
import Carrito from "./pages/Carrito";
import Mayorista from "./pages/Mayorista";
import NotFound from "./pages/NotFound";
import { CartProvider, useCart } from "@/hooks/useCart";
import { ListaMayoristaProvider } from "@/hooks/useListaMayorista";

// Caché de 5 min: evita refetch en cada navegación/foco. Un producto nuevo
// cargado en el sistema aparece tras expirar el staleTime (~5 min) o con un reload.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // datos frescos por 5 minutos
      gcTime: 10 * 60 * 1000, // retener en memoria 10 minutos
      refetchOnMount: false, // no re-consultar si hay datos frescos
      refetchOnWindowFocus: false, // no recargar al volver a la pestaña
      refetchOnReconnect: true,
    },
  },
});

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

function Layout() {
  const { pathname } = useLocation();
  // La foto de fondo solo va en la Home: en catálogo, cotizador, carrito y
  // mayorista un fondo liso mejora la lectura y hace el scroll más liviano.
  const showHeroBackground = pathname === "/";
  const { items } = useCart();
  const conBarraCarrito = pathname === "/carrito" && items.length > 0;

  return (
    // En /carrito el celular tiene una barra fija abajo (≈69px + zona segura del iPhone):
    // este espacio evita que tape el final del Footer.
    <div className={`relative flex flex-col min-h-screen ${conBarraCarrito ? "pb-24 md:pb-0" : ""}`}>
      {showHeroBackground && (
        <div className="fixed inset-0 -z-10 overflow-hidden">
          <img
            src={heroBanner}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-95 dark:opacity-100"
          />
          {/* Tinte: claro en tema claro, oscuro en tema oscuro */}
          <div className="absolute inset-0 bg-background/40 dark:bg-black/40" />
          {/* Degradado hacia el fondo de la página */}
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/30 to-background" />
          {/* Glow radial ámbar */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_40%,_hsl(36_90%_50%_/_0.10)_0%,_transparent_70%)]" />
        </div>
      )}
      <Navbar />
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/nosotros" element={<Nosotros />} />
          {/* Por ahora solo venta, sin servicios de taller: los enlaces viejos van al catálogo */}
          <Route path="/servicios" element={<Navigate to="/catalogo" replace />} />
          <Route path="/catalogo" element={<Catalogo />} />
          <Route path="/cotizador" element={<Cotizador />} />
          <Route path="/contacto" element={<Contacto />} />
          <Route path="/carrito" element={<Carrito />} />
          <Route path="/mayorista" element={<Mayorista />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
      <Footer />
      {ASISTENTE_HABILITADO && <Asistente />}
    </div>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <ScrollToTop />
        <SeoMeta />
        <MotionConfig reducedMotion="user">
          <CartProvider>
            <ListaMayoristaProvider>
              <Layout />
            </ListaMayoristaProvider>
          </CartProvider>
        </MotionConfig>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
