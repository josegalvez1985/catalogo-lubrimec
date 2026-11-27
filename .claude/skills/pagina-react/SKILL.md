---
name: pagina-react
description: Procedimiento para crear o modificar una página, componente o hook de datos del sitio Lubrimec (React 18 + TypeScript + Tailwind + shadcn/ui + React Query). Usar al agregar una ruta, una sección, un componente reutilizable, un hook que consume ORDS o al cambiar estados de carga, error y vacío.
---

# Página o componente React en Lubrimec

## 1. Dónde va cada cosa

| Qué | Dónde | Referencia real |
|---|---|---|
| Página (ruta) | `src/pages/<Nombre>.tsx` + `<Route>` en `src/App.tsx` | `src/pages/Carrito.tsx` |
| Componente del sitio | `src/components/<Nombre>.tsx` | `src/components/ArticleCard.tsx` |
| Primitivas de UI | `src/components/ui/` (shadcn; no se editan salvo necesidad) | `button.tsx`, `dialog.tsx`, `sheet.tsx`, `skeleton.tsx` |
| Hook de datos remotos | `src/hooks/use<Nombre>.tsx` | `src/hooks/useRubros.tsx` |
| Estado persistente del cliente | Provider + `localStorage` | `src/hooks/useCart.tsx`, `useListaMayorista.tsx` |
| Datos del negocio | `src/data/negocio.ts` | horarios, FAQ, dirección |
| Constantes (WhatsApp, API, descuentos) | `src/lib/config.ts` | |
| SEO por ruta | `PAGE_META` en `src/lib/seo.ts` + `public/sitemap.xml` | |
| Guía del asistente | `armarGuia()` en `src/lib/asistente.ts` | |

## 2. Hook de datos (patrón de `useRubros.tsx`)

```tsx
async function fetchX(): Promise<X[]> {
  const all: X[] = [];
  let url: string | null = `${API_BASE}/josegalvez/paginaweb/<ruta>`;
  while (url) {                                   // ORDS pagina: seguir next.$ref
    const res = await fetch(url, { headers: { Accept: "application/json" }, redirect: "follow" });
    if (!res.ok) throw new Error(`Fetch error ${res.status}`);
    const data = await res.json().catch(() => ({}));
    for (const it of data.items || []) all.push({ ...it, id_x: Number(it.id_x) }); // ORDS puede mandar números como texto
    url = data.next?.$ref ?? null;
  }
  return all;
}

export function useX() {
  const query = useQuery({ queryKey: ["x"], queryFn: fetchX, retry: 1 });
  return {
    x: query.data ?? X_FIXTURE,                   // fallback de src/data/ si existe
    loading: query.isLoading,
    error: query.isError ? "Error al cargar x" : null,
  };
}
```

- El `QueryClient` de `App.tsx` ya fija `staleTime` 5 min, sin refetch al enfocar: no repetirlo por query salvo motivo (como `useVisitas`, `staleTime: Infinity`).
- POST: petición simple de CORS (sin body o `text/plain`, solo `Accept`). Ver `useVisitas.tsx` y `preguntar()` en `src/lib/asistente.ts`.

## 3. Estados de la página
Tomar como referencia `src/pages/Catalogo.tsx`:
1. **Cargando**: `Skeleton` con la forma del contenido final (grilla de 8 tarjetas).
2. **Error**: el `error` del hook en `text-destructive`; si hay fallback local, la página sigue usable.
3. **Vacío**: ícono de Lucide + título + explicación + acción ("Limpiar filtros").
4. **Datos**: con `motion.div` de Framer Motion para entrar; elementos clicables con `tabIndex`, `role`, `aria-label` y Enter/Espacio.
5. **Sin stock / stock insuficiente** cuando aplica (carrito no deja pasar del stock; mayorista sí, con aviso).

## 4. Estilo
- Clases de Tailwind con tokens: `bg-card`, `text-foreground`, `text-muted-foreground`, `bg-primary text-primary-foreground`, `border-border`; ámbar como texto con `text-primary-text`, WhatsApp con `bg-whatsapp text-whatsapp-foreground`, estados con `success` / `warning` / `promo`. Nada de colores fijos (`#fff`, `bg-white`, `green-500`) que rompan el modo oscuro o el contraste AA.
- Accesibilidad: objetivos táctiles ≥ 44px (`size-11` / `min-h-11`), foco `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`, `label` en cada campo, modales con `Dialog`/`Sheet` de shadcn, error distinto de vacío (con "Reintentar").
- Mobile-first (`grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4`); en móvil, paneles laterales como `Sheet`/`Drawer`.
- Precios: `new Intl.NumberFormat("es-PY")` con `Gs.`; si hay descuento, mostrar precio de lista y precio web.
- Imágenes exportables: `src/lib/pngExport.ts`; imágenes de producto: `src/lib/imageCache.ts`.

## 5. Ruta nueva: checklist
- [ ] `<Route>` en `src/App.tsx` (dentro de `Layout`).
- [ ] `PAGE_META` en `src/lib/seo.ts` (título ≤ 60, descripción ≤ 160; `noindex` si es personal como el carrito).
- [ ] `public/sitemap.xml` si se indexa.
- [ ] Enlace en `Navbar.tsx` (`href`) y/o `Footer.tsx`.
- [ ] Página descrita en `armarGuia()` (`src/lib/asistente.ts`).
- [ ] Tabla de páginas y árbol del `README.md`.

## 6. Cierre
- `npx tsc --noEmit -p tsconfig.app.json`, `npx eslint <archivos>`, `npm run test`; `npm run build` si tocaste SEO, `vite.config.ts` o `public/`.
- Pasos de prueba manual: celular y escritorio, claro y oscuro, API caída.
