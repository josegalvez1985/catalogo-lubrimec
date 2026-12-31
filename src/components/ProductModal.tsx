import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, Copy, Check, Loader2, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, MessageCircle, Download, ShoppingCart, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogPortal, DialogOverlay, DialogClose, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import ProductPlaceholder from "@/components/ProductPlaceholder";
import { API_BASE, WHATSAPP_NUMBER } from "@/lib/config";
import lubrimecLogo from "@/assets/lubrimec-logo.png";
import type { Articulo } from "@/hooks/useArticulos";
import { buildProductCanvas } from "@/lib/productCanvas";
import { useCart } from "@/hooks/useCart";
import type { RankBadge } from "@/lib/salesRanking";

interface ProductModalProps {
  articulo: Articulo | null;
  isOpen: boolean;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  rankBadge?: RankBadge;
}

const fmt = (n: number) => new Intl.NumberFormat("es-PY").format(n);

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const ProductModal: React.FC<ProductModalProps> = ({
  articulo, isOpen, onClose, onPrev, onNext, hasPrev, hasNext, rankBadge,
}) => {
  const [zoomed, setZoomed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copying, setCopying] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [added, setAdded] = useState(false);
  const [cantidad, setCantidad] = useState(1);
  const { addItem, getCantidad } = useCart();

  // Swipe táctil
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    // Solo activar si el movimiento es principalmente horizontal y supera 60px
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0 && hasNext) onNext?.();
      if (dx > 0 && hasPrev) onPrev?.();
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  // El padre recrea estos handlers en cada render. Se leen desde un ref para
  // que el efecto de abajo corra una sola vez por apertura del modal.
  const latest = useRef({ onClose, onPrev, onNext, hasPrev, hasNext, zoomed });
  latest.current = { onClose, onPrev, onNext, hasPrev, hasNext, zoomed };

  // Flechas del teclado + botón "Atrás" del celular.
  // Escape, foco atrapado y bloqueo de scroll los maneja el Dialog (Radix).
  useEffect(() => {
    if (!isOpen) return;

    // Una sola entrada de historial por apertura: "Atrás" cierra el modal
    window.history.pushState({ modal: true }, "");
    let closedByBack = false;

    const handleKeyDown = (e: KeyboardEvent) => {
      const h = latest.current;
      if (e.key === "ArrowLeft" && h.hasPrev) h.onPrev?.();
      if (e.key === "ArrowRight" && h.hasNext) h.onNext?.();
    };

    const handlePopState = () => {
      if (latest.current.zoomed) {
        // "Atrás" con la imagen ampliada solo cierra el zoom
        setZoomed(false);
        window.history.pushState({ modal: true }, "");
      } else {
        closedByBack = true;
        latest.current.onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("popstate", handlePopState);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("popstate", handlePopState);
      // Cerrado con X, fondo o Escape: quitar la entrada que agregamos
      if (!closedByBack && window.history.state?.modal) window.history.back();
    };
  }, [isOpen]);

  // Reset al cambiar de producto
  useEffect(() => {
    setZoomed(false);
    setCopied(false);
    setCopying(false);
    setDownloading(false);
    setImgLoaded(false);
    setImgError(false);
    setAdded(false);
    setCantidad(1);
  }, [articulo?.id_articulo]);

  if (!articulo) return null;

  const showImage = articulo.tiene_imagen === 1 && !imgError;
  const imgUrl = `${API_BASE}/articulos/${articulo.id_articulo}/imagen`;
  // Sin foto real, la imagen compartida lleva el logo
  const canvasSrc = showImage ? imgUrl : lubrimecLogo;

  const stock = articulo.stock ?? 0;
  const tieneStock = stock > 0;
  const enCarrito = getCantidad(articulo.id_articulo);
  const limiteAlcanzado = articulo.stock != null && enCarrito >= stock;
  const maxAgregar = articulo.stock != null ? Math.max(0, stock - enCarrito) : 99;
  const cantidadOk = Math.max(1, Math.min(cantidad, maxAgregar || 1));

  const tieneDescuento =
    articulo.precio != null && articulo.precioLista != null && articulo.precioLista > articulo.precio;
  const pctDescuento = tieneDescuento
    ? Math.round((1 - articulo.precio! / articulo.precioLista!) * 100)
    : 0;

  const handleCopy = async () => {
    if (copying) return;
    setCopying(true);
    try {
      const blob = await buildProductCanvas(canvasSrc, articulo, rankBadge);

      if (navigator.clipboard && typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        setCopied(true);
      } else {
        throw new Error("Clipboard API no disponible (requiere HTTPS)");
      }
    } catch (err) {
      console.error(err);
      try {
        const text = [
          articulo.descripcion_articulo,
          articulo.descripcion_marca ? `Marca: ${articulo.descripcion_marca}` : "",
          articulo.precio != null ? `Gs. ${fmt(articulo.precio)}` : "",
          tieneStock ? `${stock} en stock` : "Sin stock",
        ].filter(Boolean).join(" — ");
        await navigator.clipboard.writeText(text);
        setCopied(true);
      } catch {
        toast.error("No se pudo copiar", { description: "Revisá que la conexión sea segura (HTTPS)." });
      }
    } finally {
      setCopying(false);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const blob = await buildProductCanvas(canvasSrc, articulo, rankBadge);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${articulo.descripcion_articulo.replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || "producto"}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      toast.error("No se pudo generar la imagen", { description: "Intentá de nuevo." });
    } finally {
      setDownloading(false);
    }
  };

  const handleAdd = () => {
    if (!tieneStock || limiteAlcanzado) return;
    addItem(articulo, cantidadOk);
    setCantidad(1);
    setAdded(true);
    setTimeout(() => setAdded(false), 3000);
  };

  const whatsappMsg = encodeURIComponent(
    `Hola, consulto por: ${articulo.descripcion_articulo}${articulo.precio != null ? ` (Gs. ${fmt(articulo.precio)})` : ""}`
  );
  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${whatsappMsg}`;

  const navBtn = `top-1/2 -translate-y-1/2 z-20 size-12 flex items-center justify-center rounded-full bg-background/90 hover:bg-background text-foreground shadow-lg transition active:scale-95 ${focusRing}`;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPortal>
        <DialogOverlay className="bg-black/70 md:backdrop-blur-sm" />
        {/* Sin transform de posicionamiento: así los elementos `fixed` de adentro (flechas, zoom) se anclan al viewport */}
        <DialogPrimitive.Content
          className="fixed inset-0 z-50 m-auto h-fit max-h-[92dvh] w-[calc(100%-4rem)] sm:w-full sm:max-w-lg overflow-y-auto bg-card border border-border rounded-2xl shadow-2xl focus:outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0"
          onEscapeKeyDown={(e) => {
            // Con la imagen ampliada, Escape solo cierra el zoom
            if (zoomed) {
              e.preventDefault();
              setZoomed(false);
            }
          }}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <DialogDescription className="sr-only">
            Detalle del producto, precio, stock y opciones para agregarlo al carrito o consultar por WhatsApp.
          </DialogDescription>

          {/* Prev/Next: a los costados de la pantalla, con buen tamaño táctil */}
          {hasPrev && (
            <button
              type="button"
              onClick={onPrev}
              className={`${navBtn} fixed left-1 sm:left-4`}
              aria-label="Producto anterior"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}
          {hasNext && (
            <button
              type="button"
              onClick={onNext}
              className={`${navBtn} fixed right-1 sm:right-4`}
              aria-label="Producto siguiente"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          )}

          <DialogClose
            className={`absolute top-2 right-2 z-20 size-11 flex items-center justify-center rounded-full bg-background/80 hover:bg-background text-foreground transition ${focusRing}`}
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </DialogClose>

          {/* Imagen con skeleton mientras carga */}
          <div
            className={`relative w-full bg-white flex items-center justify-center p-4 sm:p-6 rounded-t-2xl ${showImage ? "cursor-zoom-in" : ""}`}
            style={{ minHeight: "220px", maxHeight: "42vh" }}
            onClick={() => showImage && setZoomed(true)}
          >
            {showImage ? (
              <>
                {!imgLoaded && (
                  <div className="absolute inset-0 bg-muted animate-pulse rounded-t-2xl" />
                )}
                <img
                  src={imgUrl}
                  alt={articulo.descripcion_articulo}
                  className={`max-w-full object-contain transition-opacity duration-300 ${imgLoaded ? "opacity-100" : "opacity-0"}`}
                  style={{ maxHeight: "38vh" }}
                  onLoad={() => setImgLoaded(true)}
                  onError={() => setImgError(true)}
                />
              </>
            ) : (
              <div className="w-full h-[180px]">
                <ProductPlaceholder rubro={articulo.descripcion_rubro} iconClassName="w-24 h-24" />
              </div>
            )}
            <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5">
              {rankBadge && (
                <span className={`inline-flex items-center text-xs font-bold px-2 py-0.5 rounded-full ${rankBadge.className}`}>
                  {rankBadge.emoji} {rankBadge.label}
                </span>
              )}
              {articulo.valoracion_marca != null && (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white/90 shadow-sm"
                  title="Valoración de la marca"
                  aria-label={`Marca valorada con ${articulo.valoracion_marca} de 5 estrellas`}
                >
                  Marca
                  <span className="inline-flex gap-0.5 text-sm" aria-hidden="true">
                    {Array.from({ length: 5 }, (_, i) => (
                      <span key={i} className={i < articulo.valoracion_marca! ? "text-yellow-400" : "text-white/30"}>★</span>
                    ))}
                  </span>
                </span>
              )}
            </div>
            {showImage ? (
              <button
                type="button"
                className={`absolute bottom-1 right-1 size-11 flex items-center justify-center rounded-full bg-black/40 text-white/90 hover:bg-black/60 transition ${focusRing}`}
                onClick={(e) => { e.stopPropagation(); setZoomed(true); }}
                aria-label="Ampliar imagen"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            ) : (
              <span className="absolute bottom-3 left-3 text-xs font-medium bg-black/60 text-white/90 px-1.5 py-0.5 rounded">
                Sin foto
              </span>
            )}
          </div>

          {/* Indicador de swipe en mobile */}
          {(hasPrev || hasNext) && (
            <div className="flex justify-center gap-1.5 py-2 sm:hidden" aria-hidden="true">
              {hasPrev && <span className="text-xs text-muted-foreground">← anterior</span>}
              {hasPrev && hasNext && <span className="text-xs text-muted-foreground">·</span>}
              {hasNext && <span className="text-xs text-muted-foreground">siguiente →</span>}
            </div>
          )}

          {/* Details */}
          <div className="p-5 sm:p-6 space-y-4">
            <div>
              <DialogTitle className="text-lg font-semibold text-foreground font-sans leading-snug tracking-normal">
                {articulo.descripcion_articulo}
              </DialogTitle>
              {/* Metadata tags */}
              {(articulo.descripcion_rubro || articulo.descripcion_viscosidad) && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {articulo.descripcion_rubro && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-success/15 text-success border border-success/30">
                      {articulo.descripcion_rubro}
                    </span>
                  )}
                  {articulo.descripcion_viscosidad && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-secondary text-secondary-foreground border border-border">
                      Viscosidad {articulo.descripcion_viscosidad}
                    </span>
                  )}
                </div>
              )}
            </div>

            {articulo.descripcion_marca && (
              <p className="text-sm text-muted-foreground">
                Marca: <span className="text-foreground font-medium">{articulo.descripcion_marca}</span>
              </p>
            )}

            <div className="flex items-end justify-between gap-4">
              {articulo.precio != null ? (
                <div>
                  {tieneDescuento && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground line-through">
                        Gs. {fmt(articulo.precioLista!)}
                      </span>
                      <span className="text-lg font-extrabold leading-tight px-2.5 py-0.5 rounded-md whitespace-nowrap bg-promo text-promo-foreground">
                        {pctDescuento}% OFF
                      </span>
                    </div>
                  )}
                  <p className="text-2xl font-bold text-primary-text">
                    Gs. {fmt(articulo.precio)}
                  </p>
                  {tieneDescuento && (
                    <p className="text-sm font-semibold text-success">
                      Ahorrás Gs. {fmt(articulo.precioLista! - articulo.precio)}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground italic">Precio no disponible</p>
              )}

              {tieneStock ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold bg-success/15 text-success">
                  <span className="w-2 h-2 rounded-full bg-success motion-safe:animate-pulse" />
                  {stock} en stock
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold bg-destructive/15 text-destructive">
                  <span className="w-2 h-2 rounded-full bg-destructive" />
                  Sin stock
                </span>
              )}
            </div>

            {/* Acciones: primero comprar/consultar, después compartir */}
            <div className="space-y-2 pt-2">
              {tieneStock && !limiteAlcanzado && (
                <div className="flex items-center justify-between gap-3">
                  <span id="cantidad-label" className="text-sm font-medium text-foreground">Cantidad</span>
                  <div role="group" aria-labelledby="cantidad-label" className="flex items-center border border-border rounded-lg">
                    <button
                      type="button"
                      onClick={() => setCantidad(Math.max(1, cantidadOk - 1))}
                      disabled={cantidadOk <= 1}
                      className={`size-11 flex items-center justify-center rounded-l-lg text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition disabled:opacity-40 disabled:hover:bg-transparent ${focusRing}`}
                      aria-label="Menos cantidad"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-medium tabular-nums" aria-live="polite">{cantidadOk}</span>
                    <button
                      type="button"
                      onClick={() => setCantidad(Math.min(maxAgregar, cantidadOk + 1))}
                      disabled={cantidadOk >= maxAgregar}
                      className={`size-11 flex items-center justify-center rounded-r-lg text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition disabled:opacity-40 disabled:hover:bg-transparent ${focusRing}`}
                      aria-label="Más cantidad"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleAdd}
                disabled={!tieneStock || limiteAlcanzado}
                className={`w-full min-h-11 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${focusRing}`}
              >
                {added ? <Check className="w-4 h-4 shrink-0" /> : <ShoppingCart className="w-4 h-4 shrink-0" />}
                {added
                  ? "¡Agregado al carrito!"
                  : !tieneStock
                    ? "Sin stock"
                    : limiteAlcanzado
                      ? "Ya tenés todo el stock en el carrito"
                      : cantidadOk > 1
                        ? `Agregar ${cantidadOk} al carrito`
                        : "Agregar al carrito"}
              </button>

              {/* Mensaje para lectores de pantalla al agregar */}
              <p className="sr-only" role="status">{added ? "Agregado al carrito" : ""}</p>

              {enCarrito > 0 && (
                <Link
                  to="/carrito"
                  replace
                  className={`w-full min-h-11 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-primary/40 text-primary-text text-sm font-semibold hover:bg-primary/10 transition-colors ${focusRing}`}
                >
                  <ShoppingCart className="w-4 h-4 shrink-0" />
                  Ver carrito ({enCarrito} de este producto)
                </Link>
              )}

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-full min-h-11 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-whatsapp text-whatsapp-foreground text-sm font-semibold hover:bg-whatsapp/90 transition-colors ${focusRing}`}
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                {tieneStock ? "Consultar por este producto" : "Consultar disponibilidad"}
              </a>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={handleCopy}
                      disabled={copying}
                      aria-label="Copiar imagen del producto"
                      className={`min-h-11 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 text-sm font-medium transition-colors disabled:opacity-50 ${focusRing}`}
                    >
                      {copying ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : copied ? <Check className="w-4 h-4 text-success shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
                      <span className="truncate">{copying ? "Copiando..." : copied ? "¡Copiado!" : "Copiar"}</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <p>Copiar imagen del producto al portapapeles</p>
                  </TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={handleDownload}
                      disabled={downloading}
                      aria-label="Descargar imagen del producto"
                      className={`min-h-11 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 text-sm font-medium transition-colors disabled:opacity-50 ${focusRing}`}
                    >
                      {downloading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <Download className="w-4 h-4 shrink-0" />}
                      <span className="truncate">{downloading ? "Generando..." : "Descargar"}</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <p>Descargar imagen del producto</p>
                  </TooltipContent>
                </Tooltip>
              </div>
            </div>
          </div>

          {/* Fullscreen zoom overlay */}
          <AnimatePresence>
            {zoomed && showImage && (
              <motion.div
                className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 cursor-zoom-out"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setZoomed(false)}
              >
                <button
                  type="button"
                  className={`absolute top-4 right-4 size-11 flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition ${focusRing}`}
                  onClick={() => setZoomed(false)}
                  aria-label="Cerrar zoom"
                >
                  <ZoomOut className="w-5 h-5" />
                </button>
                <img
                  src={imgUrl}
                  alt={articulo.descripcion_articulo}
                  className="max-w-[95vw] max-h-[95vh] object-contain"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
};

export default ProductModal;
