import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import ProductPlaceholder from "@/components/ProductPlaceholder";
import { API_BASE } from "@/lib/config";
import { useCart } from "@/hooks/useCart";
import type { Articulo } from "@/hooks/useArticulos";
import type { RankBadge } from "@/lib/salesRanking";

interface Props {
  articulo: Articulo;
  searchQuery?: string;
  rankBadge?: RankBadge;
  /** Abre el detalle del producto */
  onOpen?: (articulo: Articulo) => void;
}

const fmt = (n: number) => new Intl.NumberFormat("es-PY").format(n);

/** Resalta coincidencias de búsqueda en un texto */
function HighlightText({ text, query }: { text: string; query?: string }) {
  if (!query || query.trim() === "") return <>{text}</>;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  const lowerQuery = query.toLowerCase();
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === lowerQuery ? (
          <mark key={i} className="bg-primary/30 text-foreground rounded-sm px-0.5">{part}</mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

const ArticleCard: React.FC<Props> = ({ articulo, searchQuery, rankBadge, onOpen }) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [hasError, setHasError] = useState(false);
  const { addItem, getCantidad } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    const node = cardRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px", threshold: 0.1 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // URL directa al Media Resource de ORDS — el navegador recibe la imagen como binario.
  const showImage = articulo.tiene_imagen === 1 && !hasError;
  const imgUrl = `${API_BASE}/josegalvez/paginaweb/articulosimg/${articulo.id_articulo}`;

  const stock = articulo.stock ?? 0;
  const tieneStock = stock > 0;
  const enCarrito = getCantidad(articulo.id_articulo);
  const limiteAlcanzado = articulo.stock != null && enCarrito >= stock;
  const puedeAgregar = tieneStock && !limiteAlcanzado;

  const tieneDescuento =
    articulo.precio != null && articulo.precioLista != null && articulo.precioLista > articulo.precio;
  const pctDescuento = tieneDescuento
    ? Math.round((1 - articulo.precio! / articulo.precioLista!) * 100)
    : 0;

  const handleAdd = () => {
    if (!puedeAgregar) return;
    addItem(articulo, 1);
    toast.success("Agregado al carrito", {
      description: articulo.descripcion_articulo,
      duration: 4000,
      action: { label: "Ver carrito", onClick: () => navigate("/carrito") },
    });
  };

  const addLabel = !tieneStock
    ? "Sin stock"
    : enCarrito > 0
      ? `En el carrito (${enCarrito})`
      : "Agregar";

  const addAria = !tieneStock
    ? `${articulo.descripcion_articulo}: sin stock`
    : limiteAlcanzado
      ? `${articulo.descripcion_articulo}: ya tenés todo el stock disponible en el carrito (${enCarrito})`
      : enCarrito > 0
        ? `Agregar otro ${articulo.descripcion_articulo}. Ya tenés ${enCarrito} en el carrito`
        : `Agregar ${articulo.descripcion_articulo} al carrito`;

  return (
    <div
      ref={cardRef}
      className="relative flex h-full flex-col bg-card border border-border rounded-xl p-3 sm:p-4 shadow-sm hover:shadow-lg hover:border-primary/30 md:hover:scale-[1.02] transition-shadow md:transition-all duration-200"
    >
      <div className="relative w-full aspect-square bg-white rounded-md mb-3 flex items-center justify-center overflow-hidden">
        {showImage ? (
          isVisible && (
            <img
              src={imgUrl}
              alt=""
              className="max-w-full max-h-full object-contain"
              loading="lazy"
              onError={() => setHasError(true)}
            />
          )
        ) : (
          <ProductPlaceholder rubro={articulo.descripcion_rubro} />
        )}
        <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
          {rankBadge && (
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${rankBadge.className}`}>
              {rankBadge.emoji} {rankBadge.label}
            </span>
          )}
          {articulo.valoracion_marca != null && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white/90 shadow-sm"
              title="Valoración de la marca"
              aria-label={`Marca valorada con ${articulo.valoracion_marca} de 5 estrellas`}
            >
              Marca
              <span className="inline-flex gap-px" aria-hidden="true">
                {Array.from({ length: 5 }, (_, i) => (
                  <span key={i} className={i < articulo.valoracion_marca! ? "text-yellow-400" : "text-white/30"}>★</span>
                ))}
              </span>
            </span>
          )}
        </div>
        {!showImage && (
          <span className="absolute bottom-2 left-2 text-xs font-medium bg-black/60 text-white/90 px-1.5 py-0.5 rounded">
            Sin foto
          </span>
        )}
      </div>

      {/* El botón del título cubre toda la tarjeta (enlace extendido): un solo control para abrir el detalle */}
      <h3 className="text-sm font-medium text-foreground leading-snug font-sans">
        <button
          type="button"
          onClick={() => onOpen?.(articulo)}
          aria-label={`Ver detalles de ${articulo.descripcion_articulo}`}
          className="text-left line-clamp-2 w-full rounded-xl focus-visible:outline-none after:absolute after:inset-0 after:rounded-xl after:cursor-pointer focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-offset-2 focus-visible:after:ring-offset-background"
        >
          <HighlightText text={articulo.descripcion_articulo} query={searchQuery} />
        </button>
      </h3>
      {(articulo.descripcion_marca || articulo.descripcion_viscosidad) && (
        <p className="text-xs text-muted-foreground mt-0.5 truncate">
          {[articulo.descripcion_marca, articulo.descripcion_viscosidad].filter(Boolean).join(" · ")}
        </p>
      )}

      <div className="mt-2 min-w-0 flex-1">
        {articulo.precio != null && (
          <>
            {tieneDescuento && (
              <div className="flex flex-wrap items-center gap-x-1.5">
                <span className="text-xs text-muted-foreground line-through whitespace-nowrap">
                  Gs. {fmt(articulo.precioLista!)}
                </span>
                <span className="text-xs font-bold px-1.5 rounded whitespace-nowrap bg-promo text-promo-foreground">
                  -{pctDescuento}%
                </span>
              </div>
            )}
            <p className="text-base sm:text-lg font-bold text-primary-text">
              Gs. {fmt(articulo.precio)}
            </p>
          </>
        )}
        {tieneStock ? (
          <span className="mt-1 inline-block text-xs font-semibold text-success">
            ✔ {stock} en stock
          </span>
        ) : (
          <span className="mt-1 inline-block text-xs font-semibold text-destructive">
            Sin stock
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={handleAdd}
        disabled={!puedeAgregar}
        aria-label={addAria}
        className={`relative z-10 mt-3 w-full min-h-11 inline-flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-sm font-semibold leading-tight text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed ${
          !puedeAgregar
            ? "bg-secondary text-muted-foreground opacity-70"
            : enCarrito > 0
              ? "bg-primary/15 text-primary-text hover:bg-primary/25"
              : "bg-primary text-primary-foreground hover:bg-primary/90"
        }`}
      >
        {enCarrito > 0 ? <Check className="w-4 h-4 shrink-0" aria-hidden="true" /> : <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden="true" />}
        <span className="min-w-0">{addLabel}</span>
      </button>
    </div>
  );
};

export default ArticleCard;
