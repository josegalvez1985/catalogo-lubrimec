import { useQuery } from "@tanstack/react-query";
import { API_BASE } from "@/lib/config";
import RUBROS_FIXTURE from "@/data/rubros";

export interface Rubro {
  id_rubro: number;
  descripcion_rubro: string;
}

async function fetchRubros(): Promise<Rubro[]> {
  const res = await fetch(`${API_BASE}/web/rubros`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Fetch error ${res.status}`);
  return (await res.json()).data;
}

export function useRubros() {
  const query = useQuery({
    queryKey: ["rubros"],
    queryFn: fetchRubros,
    retry: 1,
  });

  return {
    rubros: query.data ?? RUBROS_FIXTURE,
    loading: query.isLoading,
    error: query.isError ? "Error al cargar rubros" : null,
  };
}
