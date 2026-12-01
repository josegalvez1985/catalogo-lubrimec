---
name: depuracion-sistematica
description: Procedimiento para investigar y corregir un error del sitio Lubrimec con evidencia, empezando por la tabla de fallas que ya ocurrieron (CORS con ORDS, contenido viejo por Service Worker, 404 en GitHub Pages, imágenes PNG en blanco, asistente no disponible). Usar ante cualquier bug, comportamiento raro o test que falla.
---

# Depuración sistemática

## 1. Síntoma exacto
Mensaje literal (consola del navegador, pestaña Red, status HTTP, salida del test), dispositivo y navegador, página y pasos, desde cuándo (`git log --oneline -15`, ¿se corrió algún script en APEX?). ¿Pasa en `npm run dev` (proxy `/ords`) o solo en producción?

## 2. Fallas conocidas del proyecto

| Síntoma | Causa conocida | Dónde mirar |
|---|---|---|
| "blocked by CORS policy" en localhost | Se llamó a oracleapex.com directo en vez del proxy | `.env.development` (`VITE_API_BASE=/ords`), proxy en `vite.config.ts` |
| CORS o preflight OPTIONS fallido en un POST en producción | El POST lleva `Content-Type: application/json` o headers custom | `useVisitas.tsx`, `src/lib/asistente.ts` (body `text/plain`, solo `Accept`) |
| Respuesta rechazada por el navegador pese a status 200 | El handler emite `Access-Control-Allow-Origin` y ORDS agrega otro | Handler en `sql/*.sql` |
| Celulares ven una versión vieja del sitio | Service Worker de la PWA antigua cacheando | `public/sw.js` (kill switch), `src/main.tsx`; no reintroducir SW |
| Producto nuevo en APEX no aparece | Caché de React Query (`staleTime` 5 min) | `src/App.tsx`; recargar |
| Solo aparecen los primeros artículos/rubros | No se sigue la paginación de ORDS | `next.$ref` en el hook |
| Pocos productos con `publicable: true` en `catalogo.json` | El indicador debe reflejar disponibilidad, no si hay una foto descargada localmente | `scripts/bajar-imagenes.mjs`; `imagen_local` distingue las fotos propias |
| Filtros con datos viejos o fijos | La API falló y se usa el fallback local | `src/data/rubros.ts`, `marcas.ts`, `viscosidades.ts` |
| Recargar `/cotizador` da 404 | GitHub Pages no conoce las rutas de React Router | `public/404.html` + script del `<head>` de `index.html` |
| Google no indexa una página o muestra mal el título | Ruta sin entrada en `PAGE_META` (sin `dist/<ruta>.html`, responde 404) | `src/lib/seo.ts`, plugin `seoPages` en `vite.config.ts`, `public/sitemap.xml` |
| Falla `seo.test.ts` ("expected N to be less than or equal to 160") | Descripción SEO de más de 160 caracteres (o título de más de 60) | `PAGE_META` en `src/lib/seo.ts`. Al 25/11/2026 la de `/` mide 161 |
| Imagen PNG en blanco o que no se genera (sobre todo iOS/Safari) | Canvas que supera el límite de lado o de área | `calcPixelRatio` en `src/lib/pngExport.ts` |
| Imagen exportada sin fotos de productos | Imágenes sin terminar de cargar o sin `crossOrigin` | `src/lib/pngExport.ts`, `src/lib/imageCache.ts` |
| Texto borroso al pegar la imagen en WhatsApp | WhatsApp recomprime imágenes muy anchas | `anchoObjetivo` de `capturarNodoPng` en `src/lib/pngExport.ts`; comentarios de `QuotationModal.tsx` sobre compartir/copiar/descargar |
| "Copiar requiere una conexión segura (HTTPS)" | La API de portapapeles no existe fuera de HTTPS (por ejemplo, el celular entrando a la IP del dev server) | Probar en `localhost` o en producción; el código ya cae a descargar |
| Rutas rotas o assets 404 tras cambiar de dominio o subdirectorio | `base`, `basename` y `pathSegmentsToKeep` desalineados | `vite.config.ts`, `src/App.tsx`, `public/404.html` |
| Cotización con error 500 | IDs de marca de filtro o aceite que no existen para ese modelo | `COTIZACION_ENDPOINT_SOLUCION.md`, URL de `cotizacion/...` en `Cotizador.tsx` |
| Asistente: "no está disponible" (503) | Clave no cargada o scripts sin correr | `PKG_PW_IA.fijar_clave`, `PKG_PW_IA.probar` |
| Asistente: 429 | Límite del dispositivo (30) o total del día (100) | `PW_IA_CONFIG`, `PW_IA_CONSULTAS` |
| Asistente: 400 "not scoped to a workspace" | La clave necesita el id de workspace | `PKG_PW_IA.fijar_workspace_id` |
| Asistente con categorías o precios desactualizados | Vistas `V_PW_IA_*` armadas con SQL viejo | Volver a correr `sql/asistente-vistas.sql` |
| Asistente que ofrece servicios de taller o datos viejos del negocio | Guía desactualizada | `armarGuia()` en `src/lib/asistente.ts`, `src/data/negocio.ts` |
| `npm run lint` con ~19 errores | Preexistentes (shadcn `ui/`, `tailwind.config.ts`, hooks con `any`) | Juzgar solo los archivos cambiados |

## 3. Reproducir
Pasos mínimos. En el navegador: consola y pestaña Red (URL, método, headers, status, cuerpo). En tests: `npx vitest run src/test/<archivo>`. Para la API, abrir la URL GET en el navegador.

## 4. Hipótesis
De 1 a 3, cada una con la evidencia que la confirma o la descarta. No corregir antes de confirmar una.

## 5. Corrección
Mínima y en la causa, no en el síntoma. Si la causa está en Oracle, entregar el script y las instrucciones; no se ejecuta.

## 6. Validar
`npx tsc --noEmit -p tsconfig.app.json`, `npx eslint <archivos>`, `npm run test` y la reproducción del paso 3.

## 7. Cerrar
Informar causa, corrección y cómo se verificó. **Si la falla es nueva, agregarla a la tabla del paso 2.**
