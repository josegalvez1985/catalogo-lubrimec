import { useRef, useState } from 'react';
import { X, Download, Copy, Check, Loader2, Share2, MessageCircle } from 'lucide-react';
import { API_BASE, WHATSAPP_NUMBER } from '@/lib/config';
import { TELEFONO } from '@/data/negocio';
import { capturarNodoPng, descargarBlob } from '@/lib/pngExport';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { type QuotationData } from '@/lib/quotationCanvas';
import { computeRankBadges, type RankBadge } from '@/lib/salesRanking';
import logo from '@/assets/lubrimec-logo.png';
import { toast } from 'sonner';

interface ApiAceite {
  id: number;
  nombre: string;
  precioBase: number;
  precioDescuento: number;
  totalLista: number;
  totalDescuento: number;
  stock: number;
  unidad: string;
  valoracion?: number | null;
  imagen?: {
    nombre: string;
    mimeType: string;
    datos?: string;
  };
}

interface ApiFiltro {
  id: number;
  idArticulo?: number;
  nombre: string;
  precio: number;
  valoracion?: number | null;
  rankBadge?: RankBadge;
  imagen?: any;
}

interface ApiCotizacionResultado {
  aceites: ApiAceite[];
  filtros: {
    aceite?: ApiFiltro;
    aire?: ApiFiltro;
    combustible?: ApiFiltro;
    caja?: ApiFiltro;
  };
  totales: {
    sinDescuento: number;
    conDescuento: number;
    porcentajeDescuento: number;
  };
}

interface QuotationModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: QuotationData;
  /** Cantidad de aceite elegida: se usa en el mensaje de WhatsApp (no se muestra en la imagen). */
  cantidadLitros?: string;
  cantidadGalones?: string;
  aceitesSeleccionados?: Array<{ id: number; nombre: string; precioBruto?: number | null; valoracion?: number | null }>;
  apiData?: {
    resultado: ApiCotizacionResultado;
  };
}

function ProductImage({ src, alt }: { src?: string; alt: string }) {
  const [error, setError] = useState(false);
  return (
    <div className="aspect-square w-full rounded-xl border border-border bg-white overflow-hidden flex items-center justify-center">
      {src && !error ? (
        <img
          src={src}
          alt={alt}
          crossOrigin="anonymous"
          loading="lazy"
          onError={() => setError(true)}
          className="w-full h-full object-contain"
        />
      ) : (
        <span className="px-2 text-center text-xs font-medium text-muted-foreground">
          {alt}
        </span>
      )}
    </div>
  );
}

const fmt = (v: number) => `Gs. ${new Intl.NumberFormat('es-PY').format(Math.round(v))}`;

/** Estrellas de valoración de marca (fijas, del endpoint /marcas) */
function MarcaStars({ valoracion, size = 'sm' }: { valoracion: number; size?: 'sm' | 'lg' }) {
  const px = size === 'lg' ? '24px' : '13px';
  return (
    <span className="inline-flex gap-px leading-none" aria-label={`${valoracion} de 5 estrellas`}>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} style={{ fontSize: px }} className={i < valoracion ? 'text-warning' : 'text-muted-foreground/40'}>★</span>
      ))}
    </span>
  );
}

function PriceBlock({
  lista,
  desc,
  size = 'sm',
  align = 'center',
  inverted = false,
}: {
  lista?: number;
  desc?: number;
  size?: 'sm' | 'lg' | 'smBig' | 'lgBig';
  align?: 'left' | 'center' | 'right';
  inverted?: boolean;
}) {
  if (lista == null || lista <= 0) return null;
  const tieneDesc = desc != null && desc > 0 && desc < lista;
  const diff = tieneDesc ? lista - desc! : 0;
  const listaCls =
    size === 'lgBig' ? 'text-lg' : size === 'smBig' ? 'text-base' : size === 'lg' ? 'text-xs' : 'text-[10px]';
  const precioCls =
    size === 'lgBig'
      ? 'text-3xl font-extrabold'
      : size === 'smBig'
        ? 'text-xl font-bold'
        : size === 'lg'
          ? 'text-lg font-extrabold'
          : 'text-xs font-bold';
  const ahorroCls =
    size === 'lgBig'
      ? 'text-base font-bold'
      : size === 'smBig'
        ? 'text-sm font-semibold'
        : size === 'lg'
          ? 'text-xs font-bold'
          : 'text-[9px] font-semibold';
  const alignCls = align === 'right' ? 'text-right' : align === 'left' ? 'text-left' : 'text-center';
  const mutedCls = inverted ? 'text-primary-foreground/80' : 'text-muted-foreground';
  const mainCls = inverted ? 'text-primary-foreground' : 'text-foreground';
  const saveCls = inverted ? 'text-primary-foreground' : 'text-success';
  return (
    <div className={`${alignCls} leading-tight`}>
      {tieneDesc ? (
        <>
          <p className={`${listaCls} ${mutedCls} line-through`}>{fmt(lista)}</p>
          <p className={`${precioCls} ${mainCls}`}>{fmt(desc!)}</p>
          <p className={`${ahorroCls} ${saveCls}`}>Ahorrás {fmt(diff)}</p>
        </>
      ) : (
        <p className={`${precioCls} ${mainCls}`}>{fmt(lista)}</p>
      )}
    </div>
  );
}

export default function QuotationModal({
  isOpen,
  onClose,
  data,
  cantidadLitros,
  cantidadGalones,
  aceitesSeleccionados,
  apiData,
}: QuotationModalProps) {
  const captureRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  // Mientras capturamos, forzamos el layout de 3 columnas (imagen | precio | total)
  // sin importar el ancho de pantalla. Las clases `sm:` dependen del viewport, así
  // que en móvil no servirían para la imagen: por eso usamos esta bandera.
  const [capturing, setCapturing] = useState(false);

  // Ancho FIJO del contenido (las filas se renderizan siempre a este ancho, donde
  // el grid de 3 columnas se ve equilibrado y sin huecos). El alto es automático:
  // la imagen se ajusta a la altura real del contenido según la cantidad de objetos.
  const CONTENT_WIDTH = 1100;

  // Captura con el motor compartido de src/lib/pngExport.ts (el mismo de la lista
  // mayorista): pixelRatio acotado a los límites de canvas de iOS/Safari.
  // anchoObjetivo: si se indica, fija el ancho final de la imagen en px (tope).
  const generarPng = (anchoObjetivo?: number) =>
    capturarNodoPng(captureRef.current, {
      contentWidth: CONTENT_WIDTH,
      anchoObjetivo,
      onAntes: () => setCapturing(true),
      onDespues: () => setCapturing(false),
    });

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const png = await generarPng();
      if (!png) return;
      descargarBlob(png, `cotizacion-lubrimec-${Date.now()}.png`);
    } catch (e) {
      console.error('Error generando PNG:', e);
      toast.error('No se pudo generar la imagen', { description: 'Intentá de nuevo.' });
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    setCopying(true);
    try {
      // El portapapeles de imágenes sólo existe en contexto seguro (HTTPS/localhost).
      // En HTTP (p. ej. probando por IP de red) navigator.clipboard es undefined:
      // avisamos y descargamos como respaldo en vez de crashear.
      if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
        toast.info('Copiar requiere una conexión segura (HTTPS)', { description: 'Descargando la imagen…' });
        await handleDownload();
        return;
      }

      // Safari/iOS invalidan el permiso de escritura al portapapeles si entre el
      // gesto del usuario y el write() transcurre demasiado tiempo (la generación
      // del PNG es async). Pasar una Promise<Blob> como valor del ClipboardItem
      // mantiene vivo el gesto: el navegador espera a que la promesa resuelva.
      // Máxima calidad (sin acotar el ancho).
      const pngPromise = generarPng().then((png) => {
        if (!png) throw new Error('No se pudo generar el PNG');
        return png;
      });

      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': pngPromise }),
      ]);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error('Error copiando imagen:', e);
      // Fallback: si el portapapeles rechaza la imagen (PNG muy grande en algunos
      // navegadores, permiso revocado, etc.), no dejar al usuario sin resultado.
      try {
        await handleDownload();
      } catch {
        toast.error('No se pudo copiar ni descargar la imagen', { description: 'Intentá de nuevo.' });
      }
    } finally {
      setCopying(false);
    }
  };

  const handleShare = async () => {
    setSharing(true);
    let png: Blob | null = null;
    try {
      png = await generarPng();
      if (!png) return;
      const nombre = `cotizacion-lubrimec-${Date.now()}.png`;
      const file = new File([png], nombre, { type: 'image/png' });
      if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Cotización Lubrimec' });
      } else {
        // Escritorio u otros navegadores sin "compartir archivos": se descarga la imagen.
        descargarBlob(png, nombre);
        toast.info('Tu navegador no permite compartir la imagen', { description: 'Se descargó para que la adjuntes.' });
      }
    } catch (e) {
      // El cliente cerró el panel de compartir: no es un error.
      if (e instanceof DOMException && e.name === 'AbortError') return;
      console.error('Error compartiendo imagen:', e);
      // Safari/iOS rechaza share() si pasó mucho tiempo desde el toque (la captura tarda):
      // con la imagen ya generada, se descarga en vez de dejar al cliente sin resultado.
      if (png) {
        descargarBlob(png, `cotizacion-lubrimec-${Date.now()}.png`);
        toast.info('No se pudo abrir el panel para compartir', { description: 'Se descargó la imagen.' });
      } else {
        toast.error('No se pudo generar la imagen', { description: 'Intentá de nuevo.' });
      }
    } finally {
      setSharing(false);
    }
  };

  if (!isOpen) return null;

  const aceites = aceitesSeleccionados ?? apiData?.resultado.aceites ?? [];
  const filtros = apiData?.resultado.filtros ?? {};

  const pct = apiData?.resultado.totales.porcentajeDescuento ?? 0;

  // Precios por id_articulo del aceite (vienen de la cotización).
  // lista/desc = aceite solo; totalLista/totalDesc = aceite + filtros.
  const aceitePrecios = new Map<
    number,
    { lista: number; desc: number; totalLista: number; totalDesc: number }
  >(
    (apiData?.resultado.aceites ?? []).map((a) => [
      a.id,
      {
        lista: a.precioBase,
        desc: a.precioDescuento,
        totalLista: a.totalLista,
        totalDesc: a.totalDescuento,
      },
    ])
  );
  const filtrosList = [
    { key: 'aceite', tipo: 'Filtro de aceite', filtro: filtros.aceite },
    { key: 'aire', tipo: 'Filtro de aire', filtro: filtros.aire },
    { key: 'combustible', tipo: 'Filtro de combustible', filtro: filtros.combustible },
    { key: 'caja', tipo: 'Filtro de caja', filtro: filtros.caja },
  ].filter((f) => f.filtro);

  // Ranking de ventas por aceite: usa el badge precalculado en el item (grupo completo)
  // y cae al recálculo local con cantidad_vendida si no viniera.
  const aceiteRankBadges = computeRankBadges(
    (data.items ?? []).map((it) => ({ id_articulo: it.id, cantidad_vendida: it.cantidad_vendida }))
  );
  const aceiteBadgeById = new Map<number, RankBadge>();
  for (const it of data.items ?? []) {
    const b = it.rankBadge ?? aceiteRankBadges.get(it.id);
    if (b) aceiteBadgeById.set(it.id, b);
  }

  // Suma de filtros (lista y con descuento) para el total por aceite
  const filtrosListaSum = filtrosList.reduce((s, f) => s + (f.filtro!.precio || 0), 0);
  const filtrosDescSum = pct > 0 ? filtrosListaSum * (1 - pct / 100) : filtrosListaSum;

  const conDesc = (v: number) => (pct > 0 ? v * (1 - pct / 100) : v);

  const imgUrl = (id: number) =>
    `${API_BASE}/articulos/${id}/imagen`;

  const fechaActual = new Intl.DateTimeFormat('es-PY', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  // Mensaje de WhatsApp con lo que ve el cliente: vehículo, productos con cantidad y
  // precio (con el descuento aplicado) y total.
  const cantidadTexto = (id: number) => {
    const unidad = apiData?.resultado.aceites.find((x) => x.id === id)?.unidad;
    return unidad === 'GAL' ? `${cantidadGalones || '1'} gal` : `${cantidadLitros || '4'} L`;
  };
  const lineasWsp: string[] = [
    `Hola, quiero pedir estos productos de mi cotización${data?.modelo ? ` para ${data.modelo}` : ''}:`,
  ];
  if (data?.viscosidad) lineasWsp.push(`Viscosidad: ${data.viscosidad}`);
  lineasWsp.push('', aceites.length === 1 ? 'Aceite:' : 'Opciones de aceite:');
  let totalUnico: number | undefined;
  for (const a of aceites) {
    const p = aceitePrecios.get(a.id);
    const bruto = 'precioBruto' in a ? a.precioBruto ?? undefined : undefined;
    const desc = p?.desc ?? (bruto != null ? conDesc(bruto) : undefined);
    const totalDesc = p?.totalDesc ?? (bruto != null ? conDesc(bruto) + filtrosDescSum : undefined);
    lineasWsp.push(`• ${a.nombre} - ${cantidadTexto(a.id)}${desc != null && desc > 0 ? ` - ${fmt(desc)}` : ''}`);
    if (filtrosList.length > 0 && totalDesc != null && totalDesc > 0) {
      lineasWsp.push(`  Total con filtros: ${fmt(totalDesc)}`);
    }
    if (aceites.length === 1) totalUnico = totalDesc;
  }
  if (filtrosList.length > 0) {
    lineasWsp.push('', filtrosList.length === 1 ? 'Filtro:' : 'Filtros:');
    for (const { tipo, filtro } of filtrosList) {
      lineasWsp.push(`• ${tipo}: ${filtro!.nombre} - 1 u. - ${fmt(conDesc(filtro!.precio))}`);
    }
  }
  if (pct > 0) lineasWsp.push('', `Precios con ${pct}% de descuento.`);
  lineasWsp.push(
    totalUnico != null && totalUnico > 0
      ? `Total: ${fmt(totalUnico)}`
      : 'Te confirmo cuál de las opciones quiero.'
  );
  const urlWhatsApp = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lineasWsp.join('\n'))}`;
  const ocupado = downloading || copying || sharing;

  return (
    <Dialog open={isOpen} onOpenChange={(abierto) => { if (!abierto) onClose(); }}>
      {/* Radix aporta rol de diálogo, foco atrapado y cierre con Escape. Se oculta su botón X (16px)
          y se usa el del encabezado, de 44px. */}
      <DialogContent className="block w-[calc(100%-2rem)] max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border-border bg-card p-0 shadow-2xl sm:rounded-2xl [&>button]:hidden">
          {/* Header */}
          <div className="sticky top-0 z-10 flex items-center justify-center border-b border-border bg-card/95 backdrop-blur px-6 py-4">
            <DialogTitle className="text-xl font-bold leading-normal text-foreground">Cotización</DialogTitle>
            <DialogDescription className="sr-only">
              Presupuesto de aceite y filtros. Podés pedirlo por WhatsApp, compartir la imagen, descargarla o copiarla.
            </DialogDescription>
            <DialogClose
              className="absolute right-3 inline-flex h-11 w-11 items-center justify-center rounded-lg transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </DialogClose>
          </div>

          <div ref={captureRef} className="px-4 pt-3 pb-3 space-y-4 bg-card">
            {/* Encabezado: al capturar, logo absoluto a la izquierda y texto centrado en todo el ancho */}
            <div className={`pb-1 ${capturing ? 'relative' : 'flex items-center justify-between gap-3'}`}>
              <div className={`flex items-center gap-3 shrink-0 ${capturing ? 'absolute left-0 top-1/2 -translate-y-1/2' : ''}`}>
                <img src={logo} alt="Lubrimec" className="h-16 w-auto object-contain" />
                <div className="leading-tight">
                  <p className="text-lg font-extrabold text-foreground">Lubrimec</p>
                  <p className="text-xs text-muted-foreground">Lubricantes y Filtros</p>
                </div>
              </div>
              <div className={`${capturing ? 'text-center' : 'text-right'}`}>
                {data?.modelo && (
                  <>
                    <p className={`font-extrabold text-foreground leading-tight ${capturing ? 'text-4xl' : 'text-base'}`}>{data.modelo}</p>
                    <p className={`text-muted-foreground ${capturing ? 'text-xl mt-2' : 'text-xs mt-0.5'}`}>
                      Presupuesto de aceite y filtros para tu {data.modelo}.
                    </p>
                  </>
                )}
                <p className={`text-muted-foreground ${capturing ? 'text-lg mt-1' : 'text-xs mt-0.5'}`}>{fechaActual}</p>
                {data?.marca && (
                  <div className={`flex items-center justify-end gap-1.5 flex-wrap ${capturing ? 'mt-2' : 'mt-0.5'}`}>
                    <span className={`text-muted-foreground ${capturing ? 'text-lg' : 'text-xs'}`}>
                      Marca: <span className="font-semibold text-foreground">{data.marca}</span>
                    </span>
                    {data.valoracion_marca != null && (
                      <span className="inline-flex gap-px leading-none" aria-label={`${data.valoracion_marca} de 5 estrellas`}>
                        {Array.from({ length: 5 }, (_, i) => (
                          <span key={i} style={{ fontSize: capturing ? '22px' : '13px' }} className={i < data.valoracion_marca! ? 'text-warning' : 'text-muted-foreground/40'}>★</span>
                        ))}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {pct > 0 && (
              <p className={`rounded-lg bg-promo text-center font-extrabold text-promo-foreground ${capturing ? 'py-3 text-4xl' : 'py-2 text-lg'}`}>
                {pct}% de descuento aplicado
              </p>
            )}

            {/* Marcas de filtros: fila por producto → imagen | nombre | precio */}
            {filtrosList.length > 0 && (
              <div>
                <h3 className={`font-bold text-foreground mb-2 text-center ${capturing ? 'text-2xl' : 'text-sm'}`}>
                  {filtrosList.length === 1 ? 'Filtro' : 'Filtros'}
                </h3>
                <div className="space-y-1.5">
                  {filtrosList.map(({ key, tipo, filtro }) => {
                    const filtroDesc = pct > 0 ? filtro!.precio * (1 - pct / 100) : undefined;
                    const filtroImg = filtro!.idArticulo ? imgUrl(filtro!.idArticulo) : undefined;
                    // ── Captura: tarjeta premium ──
                    if (capturing) {
                      return (
                        <div
                          key={key}
                          className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-lg flex items-stretch"
                        >
                          <div className="shrink-0 p-3">
                            <div className="w-44 rounded-xl bg-white border border-border overflow-hidden">
                              <ProductImage src={filtroImg} alt={filtro!.nombre} />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0 py-4 pr-3 flex flex-col justify-center gap-1">
                            <span className="text-sm font-bold uppercase tracking-widest text-primary-text">
                              {tipo}
                            </span>
                            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Marca</span>
                            <p className="text-xl font-extrabold text-foreground leading-tight break-words">
                              {filtro!.nombre}
                            </p>
                            {filtro!.rankBadge && (
                              <span className={`self-start text-sm font-bold px-3 py-1 rounded-full ${filtro!.rankBadge.className}`}>
                                {filtro!.rankBadge.emoji} {filtro!.rankBadge.label}
                              </span>
                            )}
                            {filtro!.valoracion != null && <MarcaStars valoracion={filtro!.valoracion} size="lg" />}
                          </div>
                          <div className="shrink-0 self-stretch bg-primary/10 border-l-2 border-primary px-5 py-4 flex flex-col items-end justify-center gap-1 min-w-[12rem]">
                            {filtroDesc != null && filtroDesc < filtro!.precio && (
                              <span className="text-base text-muted-foreground line-through">{fmt(filtro!.precio)}</span>
                            )}
                            <span className="text-3xl font-extrabold text-foreground leading-none">
                              {fmt(filtroDesc ?? filtro!.precio)}
                            </span>
                            {filtroDesc != null && filtroDesc < filtro!.precio && (
                              <span className="mt-1 inline-block rounded-full bg-success px-3 py-1 text-sm font-bold text-success-foreground">
                                Ahorrás {fmt(filtro!.precio - filtroDesc)}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    }

                    // ── Pantalla ──
                    return (
                      <div
                        key={key}
                        className="grid grid-cols-[auto_1fr_auto] items-center rounded-xl border border-border bg-secondary/20 gap-2 sm:gap-3 p-2"
                      >
                        <div className="shrink-0 w-24 sm:w-32">
                          <ProductImage src={filtroImg} alt={filtro!.nombre} />
                        </div>
                        <div className="min-w-0 leading-tight">
                          <p className="font-semibold uppercase tracking-wide text-primary-text text-[10px]">
                            {tipo}
                          </p>
                          <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Marca</p>
                          <p className="text-foreground break-words text-xs font-semibold">{filtro!.nombre}</p>
                          {filtro!.rankBadge && (
                            <span className={`inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${filtro!.rankBadge.className}`}>
                              {filtro!.rankBadge.emoji} {filtro!.rankBadge.label}
                            </span>
                          )}
                          {filtro!.valoracion != null && <MarcaStars valoracion={filtro!.valoracion} size="sm" />}
                        </div>
                        <div className="shrink-0">
                          <PriceBlock lista={filtro!.precio} desc={filtroDesc} align="right" size="sm" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Marcas de aceites: fila por producto → imagen | precio aceite | total con filtros */}
            {aceites.length > 0 && (
              <div>
                <h3 className={`font-bold text-foreground mb-2 text-center ${capturing ? 'text-2xl' : 'text-sm'}`}>
                  {aceites.length === 1 ? 'Opción de aceite' : 'Opciones de aceite — elegí la que preferís'}
                </h3>
                <div className="space-y-1.5">
                  {aceites.map((a) => {
                    const p = aceitePrecios.get(a.id);
                    const bruto = 'precioBruto' in a ? a.precioBruto ?? undefined : undefined;
                    const listaAceite = p?.lista ?? bruto;
                    const descAceite = p?.desc ?? (bruto != null ? conDesc(bruto) : undefined);
                    const totalLista = p?.totalLista ?? (bruto != null ? bruto + filtrosListaSum : undefined);
                    const totalDesc = p?.totalDesc ?? (bruto != null ? conDesc(bruto) + filtrosDescSum : undefined);
                    const tieneTotal = totalLista != null && totalLista > 0;
                    const ahorroTotal =
                      totalLista != null && totalDesc != null && totalDesc < totalLista
                        ? totalLista - totalDesc
                        : 0;
                    const rankBadge = aceiteBadgeById.get(a.id);

                    // ── Captura: tarjeta premium impactante ──
                    if (capturing) {
                      return (
                        <div
                          key={a.id}
                          className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-lg flex items-stretch"
                        >
                          <div className="shrink-0 p-3">
                            <div className="w-44 rounded-xl bg-white border border-border overflow-hidden">
                              <ProductImage src={imgUrl(a.id)} alt={a.nombre} />
                            </div>
                          </div>

                          <div className="flex-1 min-w-0 py-4 pr-3 flex flex-col justify-center gap-1">
                            <div className="flex items-start gap-2 flex-wrap">
                              <p className="text-xl font-extrabold text-foreground leading-tight break-words flex-1">
                                {a.nombre}
                              </p>
                              {rankBadge && (
                                <span className={`shrink-0 text-sm font-bold px-3 py-1 rounded-full ${rankBadge.className}`}>
                                  {rankBadge.emoji} {rankBadge.label}
                                </span>
                              )}
                            </div>
                            {'valoracion' in a && a.valoracion != null && <MarcaStars valoracion={a.valoracion} size="lg" />}
                            <div className="flex items-baseline gap-2 flex-wrap">
                              <span className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                                Aceite
                              </span>
                              <PriceBlock lista={listaAceite} desc={descAceite} align="left" size="smBig" />
                            </div>
                          </div>

                          {tieneTotal && (
                            <div className="shrink-0 self-stretch bg-primary border-l-4 border-primary/60 px-5 py-4 flex flex-col items-end justify-center gap-1 min-w-[14rem]">
                              <span className="text-xs font-bold uppercase tracking-widest text-primary-foreground/80">
                                Total aceite + filtros
                              </span>
                              {totalLista != null && totalDesc != null && totalDesc < totalLista && (
                                <span className="text-base text-primary-foreground/80 line-through">{fmt(totalLista)}</span>
                              )}
                              <span className="text-4xl font-extrabold text-primary-foreground leading-none">
                                {fmt(totalDesc ?? totalLista!)}
                              </span>
                              {ahorroTotal > 0 && (
                                <span className="mt-1 inline-block rounded-full bg-primary-foreground/15 px-3 py-1 text-sm font-bold text-primary-foreground">
                                  Ahorrás {fmt(ahorroTotal)}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    }

                    // ── Pantalla ──
                    return (
                      <div
                        key={a.id}
                        className="rounded-xl border border-border bg-secondary/20 p-2 flex flex-col gap-2 sm:grid sm:grid-cols-[minmax(11rem,1.4fr)_1fr_1fr] sm:items-center sm:gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="shrink-0 w-24 sm:w-32">
                            <ProductImage src={imgUrl(a.id)} alt={a.nombre} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-foreground leading-tight break-words font-semibold text-xs">
                              {a.nombre}
                            </p>
                            {rankBadge && (
                              <span className={`inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${rankBadge.className}`}>
                                {rankBadge.emoji} {rankBadge.label}
                              </span>
                            )}
                            {'valoracion' in a && a.valoracion != null && <MarcaStars valoracion={a.valoracion} size="sm" />}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:contents">
                          <div className="leading-tight">
                            <p className="font-semibold uppercase tracking-wide text-muted-foreground text-center text-[10px] mb-0.5">
                              Aceite
                            </p>
                            <PriceBlock lista={listaAceite} desc={descAceite} align="center" size="sm" />
                          </div>
                          <div className="leading-tight">
                            {tieneTotal ? (
                              <div className="rounded-xl bg-primary px-3 py-2 text-right">
                                <p className="font-bold uppercase tracking-wide text-primary-foreground/80 text-[10px] mb-0.5">
                                  Total aceite + filtros
                                </p>
                                <PriceBlock lista={totalLista} desc={totalDesc} size="lg" align="right" inverted />
                              </div>
                            ) : (
                              <p className="text-[10px] text-right text-muted-foreground">—</p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Llamado a la acción */}
            <div className={`rounded-xl bg-primary/10 border border-primary/30 text-center ${capturing ? 'py-6 px-8' : 'py-3 px-4'}`}>
              <p className={`font-bold text-primary-text leading-snug ${capturing ? 'text-2xl' : 'text-sm'}`}>
                Elegí el aceite que preferís y pedilo por WhatsApp.
              </p>
              <p className={`text-muted-foreground mt-1 ${capturing ? 'text-lg' : 'text-xs'}`}>
                Consultá disponibilidad por WhatsApp{' '}
                <span className="font-semibold text-foreground">{TELEFONO}</span>
              </p>
            </div>

            {/* Nota legal */}
            <div className="border-t border-border pt-4 text-center space-y-0.5">
              <p className="text-[11px] font-medium text-foreground">
                Presupuesto válido por 5 días a partir de la fecha de emisión.
              </p>
              <p className="text-[11px] text-muted-foreground">
                Los precios y promociones no aplican los días domingos ni feriados.
              </p>
              <p className="text-[11px] text-muted-foreground">
                Sujeto a disponibilidad de stock.
              </p>
              <p className={`font-bold text-primary-text pt-1 ${capturing ? 'text-lg' : 'text-xs'}`}>
                Visitá nuestro sitio web www.lubrimec.shop
              </p>
            </div>
          </div>

          {/* Acciones: cierre por WhatsApp arriba; imagen (compartir, descargar, copiar) como secundarias */}
          <div className="sticky bottom-0 space-y-2 border-t border-border bg-card/95 backdrop-blur px-3 py-3 sm:px-6 sm:py-4">
            <a
              href={urlWhatsApp}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-whatsapp px-4 py-3 text-sm font-bold text-whatsapp-foreground transition hover:bg-whatsapp/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:text-base"
            >
              <MessageCircle className="w-5 h-5 shrink-0" />
              Pedí estos productos por WhatsApp
            </a>
            <div className="flex gap-2 sm:gap-3">
              <button
                onClick={handleShare}
                disabled={ocupado}
                className="flex min-h-11 flex-1 min-w-0 items-center justify-center gap-1.5 rounded-xl border-2 border-border px-2 py-2 text-sm font-semibold text-foreground transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 sm:gap-2 sm:px-4"
              >
                {sharing ? <Loader2 className="w-5 h-5 shrink-0 animate-spin" /> : <Share2 className="w-5 h-5 shrink-0" />}
                <span className="truncate">Compartir<span className="hidden sm:inline"> imagen</span></span>
              </button>
              <button
                onClick={handleDownload}
                disabled={ocupado}
                className="flex min-h-11 flex-1 min-w-0 items-center justify-center gap-1.5 rounded-xl border-2 border-border px-2 py-2 text-sm font-semibold text-foreground transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 sm:gap-2 sm:px-4"
              >
                {downloading ? <Loader2 className="w-5 h-5 shrink-0 animate-spin" /> : <Download className="w-5 h-5 shrink-0" />}
                <span className="truncate">Descargar</span>
              </button>
              <button
                onClick={handleCopy}
                disabled={ocupado}
                className="flex min-h-11 flex-1 min-w-0 items-center justify-center gap-1.5 rounded-xl border-2 border-border px-2 py-2 text-sm font-semibold text-foreground transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 sm:gap-2 sm:px-4"
              >
                {copying ? (
                  <Loader2 className="w-5 h-5 shrink-0 animate-spin" />
                ) : copied ? (
                  <Check className="w-5 h-5 shrink-0 text-success" />
                ) : (
                  <Copy className="w-5 h-5 shrink-0" />
                )}
                <span className="truncate">{copied ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>
          </div>
      </DialogContent>
    </Dialog>
  );
}
