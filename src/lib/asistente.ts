/**
 * El asistente del sitio: un chat en un botón flotante, en todas las páginas.
 * Contrato del backend: internal/modulos/web/asistente.go (lubrimec-sys-backend-go).
 *
 * A la IA la llama nuestra API en Go (que usa la API de Claude): la clave
 * nunca llega al navegador. Acá solo se manda la pregunta con lo que el
 * backend no sabe —la conversación, la página abierta, el descuento vigente y
 * la guía del sitio— y se muestra la respuesta.
 *
 * - La IA no ve tablas ni escribe SQL: solo tiene búsquedas fijas que
 *   devuelven registros del catálogo (productos, precios, stock, repuestos
 *   por vehículo).
 * - No hay usuarios: cada dispositivo (navegador) lleva un id anónimo
 *   (`DISPOSITIVO_KEY`) y tiene 30 preguntas por día. El backend tiene además
 *   un tope total por día.
 * - La conversación vive solo en memoria: recargar la página la borra.
 */

import { useSyncExternalStore } from "react";

import { API_BASE, DESCUENTO_MAYORISTA, DESCUENTO_PORCENTAJE, WHATSAPP_NUMBER } from "@/lib/config";
import { DIRECCION, HORARIOS, MAPA_URL, PREGUNTAS_FRECUENTES, TELEFONO } from "@/data/negocio";

export const ASISTENTE_URL = `${API_BASE}/web/asistente`;
export const DISPOSITIVO_KEY = "lubrimec_dispositivo";

export type MensajeIA = {
  id: string;
  rol: "usuario" | "asistente";
  texto: string;
  /** Un fallo (sin respuesta): no se le manda a la IA como historial. */
  error?: boolean;
};

type Estado = {
  mensajes: MensajeIA[];
  /** Esperando la respuesta (puede tardar: la IA busca en el catálogo). */
  pendiente: boolean;
  usadasHoy: number | null;
  limite: number | null;
  /** El panel abierto. Acá y no en el componente: sigue abierto al navegar. */
  abierto: boolean;
};

const VACIO: Estado = {
  mensajes: [],
  pendiente: false,
  usadasHoy: null,
  limite: null,
  abierto: false,
};

/* -------------------------------------------------------------------------- */
/* La conversación: un store de módulo                                         */
/* -------------------------------------------------------------------------- */

// De módulo y no en un componente: el chat sobrevive a la navegación y una
// respuesta que llega con el panel cerrado no se pierde.
let estado: Estado = VACIO;
const oyentes = new Set<() => void>();

function fijar(parcial: Partial<Estado>) {
  estado = { ...estado, ...parcial };
  oyentes.forEach((f) => f());
}

function suscribir(f: () => void) {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

const leer = () => estado;

export function useAsistente() {
  return useSyncExternalStore(suscribir, leer, leer);
}

export function abrirAsistente(abierto: boolean) {
  fijar({ abierto });
}

export function nuevaConversacion() {
  if (estado.pendiente) return;
  fijar({ mensajes: [] });
}

/** Para los tests. */
export function reiniciarAsistente() {
  estado = VACIO;
  oyentes.forEach((f) => f());
}

let secuencia = 0;
const nuevoId = () => `m${Date.now()}-${++secuencia}`;

/** Cuántos mensajes previos viajan como contexto (el backend corta en 8). */
const HISTORIAL = 8;

/** Id anónimo del dispositivo, para el límite por día. Sin storage, uno por carga. */
let dispositivoEnMemoria: string | null = null;
function dispositivo(): string {
  try {
    let id = localStorage.getItem(DISPOSITIVO_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(DISPOSITIVO_KEY, id);
    }
    return id;
  } catch {
    dispositivoEnMemoria ??= `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return dispositivoEnMemoria;
  }
}

/**
 * Manda una pregunta y agrega la respuesta (o el error) a la conversación.
 * `pantalla`: la página abierta, para "¿cómo uso esta página?".
 */
export async function preguntar(texto: string, pantalla: string) {
  const pregunta = texto.trim();
  if (!pregunta || estado.pendiente) return;

  const historial = estado.mensajes
    .filter((m) => !m.error)
    .slice(-HISTORIAL)
    .map((m) => ({ rol: m.rol, texto: m.texto }));

  fijar({
    mensajes: [...estado.mensajes, { id: nuevoId(), rol: "usuario", texto: pregunta }],
    pendiente: true,
  });

  try {
    // text/plain y sin headers propios: es una petición "simple" para CORS,
    // así el navegador no manda preflight OPTIONS (igual que visitas).
    const res = await fetch(ASISTENTE_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      cache: "no-store",
      body: JSON.stringify({
        pregunta,
        historial,
        pantalla,
        dispositivo: dispositivo(),
        descuento: DESCUENTO_PORCENTAJE,
        guia: armarGuia(),
      }),
    });
    const r = (await res.json().catch(() => ({}))) as {
      data?: { respuesta?: string; usadas_hoy?: number; limite?: number };
      message?: string;
    };
    if (!res.ok) {
      throw new Error(r.message || "El asistente no está disponible en este momento. Probá en un rato.");
    }
    fijar({
      mensajes: [...estado.mensajes, { id: nuevoId(), rol: "asistente", texto: String(r.data?.respuesta ?? "") }],
      usadasHoy: r.data?.usadas_hoy ?? null,
      limite: r.data?.limite ?? null,
    });
  } catch (e) {
    const texto =
      e instanceof TypeError
        ? "No se pudo conectar con el asistente. Revisá tu conexión y probá de nuevo."
        : e instanceof Error
          ? e.message
          : "No se pudo obtener la respuesta.";
    fijar({ mensajes: [...estado.mensajes, { id: nuevoId(), rol: "asistente", texto, error: true }] });
  } finally {
    fijar({ pendiente: false });
  }
}

/** Vuelve a mandar la última pregunta que falló. */
export function reintentar(pantalla: string) {
  const { mensajes, pendiente } = estado;
  const ultimo = mensajes[mensajes.length - 1];
  const pregunta = mensajes[mensajes.length - 2];
  if (pendiente || !ultimo?.error || pregunta?.rol !== "usuario") return;
  fijar({ mensajes: mensajes.slice(0, -2) });
  void preguntar(pregunta.texto, pantalla);
}

/* -------------------------------------------------------------------------- */
/* La guía del sitio                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Lo que la IA sabe del negocio y de cómo se usa el sitio. Se arma con los
 * mismos datos que muestran Contacto y el Footer (src/data/negocio.ts), así
 * que un cambio de horario llega con el deploy, sin tocar el backend.
 * Tiene que salir igual en cada pregunta: el backend la cachea.
 */
export function armarGuia(): string {
  const horarios = HORARIOS.map((h) => `- ${h.day}: ${h.time}`).join("\n");
  const faq = PREGUNTAS_FRECUENTES.map((f) => `- ${f.q} ${f.a}`).join("\n");

  return `## El negocio

LUBRIMEC es un lubricentro en ${DIRECCION} (Paraguay): venta de aceites, filtros, grasas y líquidos automotrices.

Por el momento solo vende: no hace cambio de aceite, colocación de filtros, mantenimiento ni ningún otro servicio de taller. Si alguien pregunta por un servicio, decilo con amabilidad y ofrecé ayudarle a elegir los productos.

- WhatsApp y teléfono: ${TELEFONO} (https://wa.me/${WHATSAPP_NUMBER}). Es el canal para pedidos y consultas.
- Cómo llegar: ${MAPA_URL}

Horarios:
${horarios}

## Preguntas frecuentes

${faq}

## Las páginas del sitio

- [Catálogo](/catalogo): todos los productos con precio, stock y viscosidad. Se busca por texto (también por viscosidad, escrita como sea: 20W50, 20w-50 o 20 w 50) y se filtra por rubro, marca y viscosidad; arriba de la lista hay botones de viscosidad y el botón "Filtros" muestra u oculta el panel en escritorio, y abre los filtros en el celular. Un enlace a /catalogo?q=texto abre el catálogo ya buscando ese texto y /catalogo?viscosidad=20W50 lo abre filtrado por esa viscosidad. Cada producto tiene el botón "Agregar", que lo suma al carrito y avisa "Agregado al carrito" con "Ver carrito". Tocar el nombre abre el detalle, donde se elige la cantidad y se puede copiar la imagen del producto. Si los productos no cargan, aparece "Reintentar" y la opción de consultar por WhatsApp.
- Todos los precios del catálogo tienen ${DESCUENTO_PORCENTAJE}% de descuento sobre el precio de lista (se muestran los dos y el porcentaje). Al dar precios, destacá el ${DESCUENTO_PORCENTAJE}% de descuento.
- [Carrito](/carrito): el pedido armado desde el catálogo, con el ahorro total. "Hacer pedido por WhatsApp" (en el celular, "Hacer pedido" en la barra de abajo) manda el pedido a LUBRIMEC, que confirma disponibilidad y coordina la entrega o el retiro. Al quitar un producto se puede "Deshacer". Si un precio cambió desde que se agregó, el carrito lo actualiza y avisa. No hay pago en línea.
- [Cotizador](/cotizador): en 9 pasos se elige el vehículo (buscador por modelo), la viscosidad, la marca y el aceite (cada uno con su precio y stock), la cantidad y los filtros (cada filtro se puede sacar o marcar "No lo necesito"). Arma la cotización del aceite y los filtros que lleva el vehículo (solo los productos); desde ahí, "Pedí estos productos por WhatsApp" manda el detalle (con el total si se eligió un solo aceite; con varios, cada opción con su precio, para confirmar cuál), y la imagen se puede compartir, descargar o copiar. Si se sale y se vuelve en la misma pestaña, conserva lo elegido.
- [Pedido mayorista](/mayorista): para compras por volumen. Lista compacta: se toca el producto y se escribe la cantidad; "Ver mi pedido" lo muestra completo y ahí se descarga, se copia o se envía por WhatsApp. Descuento mayorista: ${DESCUENTO_MAYORISTA}%. Si un precio cambió desde que se armó el pedido, la página lo actualiza y avisa. Se puede pedir más que el stock: se confirma por WhatsApp.
- [Nosotros](/nosotros) y [Contacto](/contacto) (formulario que abre WhatsApp, con teléfono opcional, mapa y preguntas frecuentes).
- En el celular, el botón de WhatsApp está siempre arriba, en la cabecera; el menú se abre con el botón de la derecha.
- El stock que muestra el sitio es una referencia: la disponibilidad final se confirma por WhatsApp.`;
}
