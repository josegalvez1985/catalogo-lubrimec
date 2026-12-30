// Centralizar la base URL de la API para poder cambiar backend fácilmente.
// En desarrollo usamos el proxy de Vite por defecto (`/api`) para evitar CORS;
// en producción apuntamos a la API en Go (lubrimec-sys-backend-go), con la base en Neon.
const DEFAULT_BASE = import.meta.env.MODE === "development" ? "/api" : "https://lubrimec-sys-backend-go.onrender.com";

export const API_BASE = (import.meta.env.VITE_API_BASE as string) || DEFAULT_BASE;

export const WHATSAPP_NUMBER = "595974759037";

// Descuento fijo sobre el precio de lista. Lo usan el catálogo y el cotizador;
// el usuario no puede modificarlo.
export const DESCUENTO_PORCENTAJE = 40;

// Descuento de la página mayorista. Hoy coincide con el minorista, pero se
// declara aparte para poder moverlo sin tocar el precio del catálogo.
export const DESCUENTO_MAYORISTA = 40;

// El asistente (botón flotante con chat, src/components/Asistente.tsx).
// Necesita ANTHROPIC_API_KEY cargada en la API: si no, el botón aparece pero
// responde que no está disponible.
export const ASISTENTE_HABILITADO = true;
