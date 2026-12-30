import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { API_BASE, DESCUENTO_PORCENTAJE } from "@/lib/config";
import { useRubros, type Rubro } from "./useRubros";
import { useMarcas } from "./useMarcas";
import { useViscosidades } from "./useViscosidades";

export interface Articulo {
  id_articulo: number;
  descripcion_articulo: string;
  id_rubro?: number | null;
  descripcion_rubro?: string | null;
  id_marca?: number | null;
  descripcion_marca?: string | null;
  id_viscosidad?: number | null;
  descripcion_viscosidad?: string | null;
  moto_caja?: string | null;
  tiene_imagen?: number;
  stock?: number | null;
  precio?: number | null;
  precioLista?: number | null;
  cantidad_vendida?: number | null;
  valoracion_marca?: number | null;
}

/** Minúsculas, sin espacios ni guiones: "20W-50", "20 w 50" y "20w50" quedan iguales. */
export const normalizarViscosidad = (s?: string | null): string =>
  (s ?? "").toLowerCase().replace(/[\s\-–—]/g, "");

/** Precio web del catálogo: precio de lista (API) con el descuento fijo aplicado. */
export function conPrecioWeb<T extends Articulo>(a: T): T & { precioLista: number | null } {
  return {
    ...a,
    precioLista: a.precio ?? null,
    precio: a.precio != null ? Math.round(a.precio * (1 - DESCUENTO_PORCENTAJE / 100)) : a.precio,
  };
}

async function fetchArticulos(): Promise<Articulo[]> {
  const res = await fetch(`${API_BASE}/web/articulos`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Fetch error ${res.status}`);
  const { data } = await res.json();
  return data.map((it: Articulo & { descripcion: string; rubro: string; marca: string; imagen_url: string }) => ({
    ...it,
    descripcion_articulo: it.descripcion,
    descripcion_rubro: it.rubro,
    descripcion_marca: it.marca || null,
    tiene_imagen: it.imagen_url ? 1 : 0,
  }));
}

export function useArticulos() {
  const { rubros } = useRubros();
  const { marcas } = useMarcas();
  const { viscosidades } = useViscosidades();

  const query = useQuery({
    queryKey: ["articulos"],
    queryFn: fetchArticulos,
    retry: 1,
  });

  const articulos = useMemo(() => {
    const all = query.data ?? [];
    const validRubroIds = rubros.length > 0 ? new Set(rubros.map((r: Rubro) => r.id_rubro)) : null;
    const viscosidadPorId = new Map(viscosidades.map((v) => [v.id_viscosidad, v.descripcion]));
    const marcaValoracion = new Map(marcas.map((m) => [m.id_marca, m.valoracion ?? null]));
    return all
      .filter((a) => validRubroIds == null || (a.id_rubro != null && validRubroIds.has(a.id_rubro)))
      .map((a) => ({
        ...a,
        valoracion_marca: a.id_marca != null ? (marcaValoracion.get(a.id_marca) ?? null) : null,
        descripcion_viscosidad: a.id_viscosidad != null ? (viscosidadPorId.get(a.id_viscosidad) ?? null) : null,
      }));
  }, [query.data, rubros, marcas, viscosidades]);

  return {
    articulos,
    loading: query.isLoading,
    error: query.isError ? "Error al cargar articulos" : null,
    refetch: query.refetch,
    fetching: query.isFetching,
  };
}
