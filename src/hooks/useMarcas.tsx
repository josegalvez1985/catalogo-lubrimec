import { useQuery } from "@tanstack/react-query";
import { API_BASE } from "@/lib/config";
import MARCAS_FIXTURE from "@/data/marcas";

export interface Marca {
  id_marca: number;
  descripcion_marca: string;
  valoracion?: number | null;
}

async function fetchMarcas(): Promise<Marca[]> {
  const res = await fetch(`${API_BASE}/web/marcas`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Fetch error ${res.status}`);
  return (await res.json()).data;
}

export function useMarcas() {
  const query = useQuery({
    queryKey: ["marcas"],
    queryFn: fetchMarcas,
    retry: 1,
  });

  return {
    marcas: query.data ?? MARCAS_FIXTURE,
    loading: query.isLoading,
    error: query.isError ? "Error al cargar marcas" : null,
  };
}
