import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ShoppingCart, Trash2, Minus, Plus, MessageCircle, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { useCart, type CartItem } from "@/hooks/useCart";
import { useArticulos, conPrecioWeb } from "@/hooks/useArticulos";
import ProductPlaceholder from "@/components/ProductPlaceholder";
import { API_BASE, DESCUENTO_PORCENTAJE, WHATSAPP_NUMBER } from "@/lib/config";

const fmt = (n: number) => new Intl.NumberFormat("es-PY").format(n);

function CartItemImage({ item }: { item: CartItem }) {
  const [hasError, setHasError] = useState(false);
  if (item.tiene_imagen !== 1 || hasError) {
    return <ProductPlaceholder rubro={item.descripcion_rubro} iconClassName="w-10 h-10" />;
  }
  return (
    <img
      src={`${API_BASE}/articulos/${item.id_articulo}/imagen`}
      alt={item.descripcion_articulo}
      className="max-w-full max-h-full object-contain"
      loading="lazy"
      onError={() => setHasError(true)}
    />
  );
}

const Carrito = () => {
  const { items, totalItems, totalPrecio, setCantidad, removeItem, clear, restore, updatePrecios } = useCart();
  const { articulos, loading: articulosLoading } = useArticulos();

  // Al abrir el carrito, se compara cada precio con el actual del catálogo (una sola vez)
  const preciosRevisados = useRef(false);
  useEffect(() => {
    if (preciosRevisados.current || articulosLoading || articulos.length === 0 || items.length === 0) return;
    preciosRevisados.current = true;
    const actuales = new Map(articulos.map((a) => [a.id_articulo, conPrecioWeb(a)]));
    const cambios: Array<{ id_articulo: number; precio: number | null; precioLista: number | null }> = [];
    let preciosCambiados = 0;
    for (const i of items) {
      const a = actuales.get(i.id_articulo);
      if (!a || a.precio == null) continue;
      if (a.precio !== i.precio || (a.precioLista ?? null) !== (i.precioLista ?? null)) {
        cambios.push({ id_articulo: i.id_articulo, precio: a.precio, precioLista: a.precioLista ?? null });
        if (a.precio !== i.precio) preciosCambiados++;
      }
    }
    if (cambios.length) updatePrecios(cambios);
    if (preciosCambiados > 0) {
      toast(`Actualizamos el precio de ${preciosCambiados} producto${preciosCambiados !== 1 ? "s" : ""}`, { duration: 5000 });
    }
  }, [articulos, articulosLoading, items, updatePrecios]);

  const ahorroTotal = items.reduce(
    (s, i) => s + (i.precio != null && i.precioLista != null && i.precioLista > i.precio ? (i.precioLista - i.precio) * i.cantidad : 0),
    0
  );

  const buildWhatsappUrl = () => {
    const lineas = items.map((i) => {
      const sub = (i.precio ?? 0) * i.cantidad;
      const precioTxt = i.precio != null ? ` — Gs. ${fmt(i.precio)} c/u = Gs. ${fmt(sub)}` : "";
      return `• ${i.cantidad}x ${i.descripcion_articulo}${i.descripcion_marca ? ` (${i.descripcion_marca})` : ""}${precioTxt}`;
    });
    const msg =
      `Hola, quiero hacer un pedido:\n\n${lineas.join("\n")}\n\n` +
      `Total: Gs. ${fmt(totalPrecio)}` +
      (ahorroTotal > 0 ? `\nPrecios con ${DESCUENTO_PORCENTAJE}% de descuento.` : "");
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
  };

  // Vaciar sin confirmación previa, pero con "Deshacer" por si fue un toque accidental
  const handleVaciar = () => {
    const snapshot = items;
    clear();
    toast("Carrito vaciado", {
      action: { label: "Deshacer", onClick: () => restore(snapshot) },
    });
  };

  // Quitar un producto: sin confirmación previa, pero con "Deshacer"
  const handleQuitar = (item: CartItem) => {
    const posicion = items.findIndex((i) => i.id_articulo === item.id_articulo);
    removeItem(item.id_articulo);
    toast("Quitaste un producto", {
      description: item.descripcion_articulo,
      duration: 6000,
      // Reinserta solo este producto sobre el carrito actual: una foto del carrito
      // entero desharía también lo que se cambió después.
      action: {
        label: "Deshacer",
        onClick: () =>
          restore((prev) =>
            prev.some((i) => i.id_articulo === item.id_articulo)
              ? prev
              : [...prev.slice(0, posicion), item, ...prev.slice(posicion)],
          ),
      },
    });
  };

  const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

  return (
    <div className="min-h-screen">
      <div className="pt-24 pb-8 px-4 bg-gradient-to-b from-card/40 to-transparent border-b border-border">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-2" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
            CARRITO
          </h1>
          <p className="text-muted-foreground text-sm">
            {totalItems > 0 ? `${totalItems} producto${totalItems !== 1 ? "s" : ""} en tu carrito` : "Tu carrito está vacío"}
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <ShoppingCart className="w-16 h-16 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-1">No agregaste productos todavía</h3>
            <p className="text-sm text-muted-foreground mb-4">Explorá el catálogo y agregá lo que necesites.</p>
            <Link
              to="/catalogo"
              className={`inline-flex items-center gap-2 px-5 min-h-11 rounded-full text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors ${focusRing}`}
            >
              <ArrowLeft className="w-4 h-4" />
              Ir al catálogo
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              <AnimatePresence mode="popLayout">
                {items.map((item) => {
                  const sub = (item.precio ?? 0) * item.cantidad;
                  const alMaximo = item.stock != null && item.stock > 0 && item.cantidad >= item.stock;
                  return (
                    <motion.div
                      key={item.id_articulo}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.2 }}
                      className="flex gap-4 bg-card border border-border rounded-xl p-3 sm:p-4"
                    >
                      <div className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 bg-white rounded-lg flex items-center justify-center overflow-hidden">
                        <CartItemImage item={item} />
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col">
                        <h3 className="text-sm font-medium text-foreground leading-snug line-clamp-2">
                          {item.descripcion_articulo}
                        </h3>
                        {item.descripcion_marca && (
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">{item.descripcion_marca}</p>
                        )}
                        {item.precio != null ? (
                          <p className="text-sm font-bold text-primary-text mt-1">
                            {item.precioLista != null && item.precioLista > item.precio && (
                              <span className="mr-1.5 text-xs font-normal text-muted-foreground line-through">Gs. {fmt(item.precioLista)}</span>
                            )}
                            Gs. {fmt(item.precio)}
                            {item.precioLista != null && item.precioLista > item.precio && (
                              <span className="ml-1.5 rounded bg-promo px-1.5 py-0.5 text-xs font-extrabold text-promo-foreground whitespace-nowrap">
                                {DESCUENTO_PORCENTAJE}% OFF
                              </span>
                            )}
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground italic mt-1">Precio a consultar</p>
                        )}
                        {alMaximo && (
                          <p className="text-xs text-muted-foreground mt-0.5">Máximo disponible: {item.stock}</p>
                        )}

                        <div className="mt-auto pt-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center border border-border rounded-lg">
                            <button
                              type="button"
                              onClick={() => setCantidad(item.id_articulo, item.cantidad - 1)}
                              className={`size-11 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/50 rounded-l-lg transition ${focusRing}`}
                              aria-label={`Quitar uno de ${item.descripcion_articulo}`}
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-8 text-center text-sm font-medium tabular-nums" aria-live="polite">{item.cantidad}</span>
                            <button
                              type="button"
                              onClick={() => setCantidad(item.id_articulo, item.cantidad + 1)}
                              disabled={alMaximo}
                              className={`size-11 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/50 rounded-r-lg transition disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent ${focusRing}`}
                              aria-label={`Agregar uno de ${item.descripcion_articulo}`}
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1 ml-auto">
                            {item.precio != null && (
                              <span className="text-sm font-semibold text-foreground tabular-nums">Gs. {fmt(sub)}</span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleQuitar(item)}
                              className={`size-11 flex items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition ${focusRing}`}
                              aria-label={`Eliminar ${item.descripcion_articulo} del carrito`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>

            {/* Resumen */}
            <div className="mt-6 bg-card border border-border rounded-xl p-4 sm:p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-base font-semibold text-foreground">Total</span>
                <span className="text-2xl font-bold text-primary-text tabular-nums">Gs. {fmt(totalPrecio)}</span>
              </div>
              {ahorroTotal > 0 && (
                <p className="mb-3 rounded-lg bg-promo px-3 py-2 text-center text-base font-extrabold text-promo-foreground">
                  {DESCUENTO_PORCENTAJE}% de descuento: ahorrás Gs. {fmt(ahorroTotal)}
                </p>
              )}
              {/* En el celular el botón de pedido vive en la barra fija de abajo */}
              <a
                href={buildWhatsappUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className={`hidden md:inline-flex w-full items-center justify-center gap-2 px-4 min-h-12 rounded-xl bg-whatsapp text-whatsapp-foreground text-sm font-semibold hover:bg-whatsapp/90 transition-colors ${focusRing}`}
              >
                <MessageCircle className="w-5 h-5 shrink-0" />
                Hacer pedido por WhatsApp
              </a>
              <div className="flex items-center justify-between md:mt-3">
                <Link to="/catalogo" className={`inline-flex items-center gap-1.5 min-h-11 text-sm text-muted-foreground hover:text-foreground transition rounded-md ${focusRing}`}>
                  <ArrowLeft className="w-4 h-4" />
                  Seguir comprando
                </Link>
                <button
                  type="button"
                  onClick={handleVaciar}
                  className={`inline-flex items-center gap-1.5 min-h-11 text-sm text-muted-foreground hover:text-destructive transition rounded-md ${focusRing}`}
                >
                  <Trash2 className="w-4 h-4" />
                  Vaciar carrito
                </button>
              </div>
            </div>

            {/* Barra fija (solo celular): total y pedido siempre a mano */}
            <div className="fixed inset-x-0 bottom-0 z-30 md:hidden border-t border-border bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground leading-none">Total</p>
                  <p className="text-lg font-bold text-primary-text tabular-nums leading-tight">Gs. {fmt(totalPrecio)}</p>
                  {ahorroTotal > 0 && (
                    <p className="text-xs font-extrabold text-promo">{DESCUENTO_PORCENTAJE}% de descuento</p>
                  )}
                </div>
                <a
                  href={buildWhatsappUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`ml-auto inline-flex items-center justify-center gap-2 px-5 min-h-11 rounded-xl bg-whatsapp text-whatsapp-foreground text-sm font-semibold hover:bg-whatsapp/90 transition-colors ${focusRing}`}
                >
                  <MessageCircle className="w-5 h-5 shrink-0" />
                  Hacer pedido
                </a>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Carrito;
