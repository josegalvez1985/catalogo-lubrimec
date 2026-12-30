import { useQuery } from "@tanstack/react-query";
import { API_BASE } from "@/lib/config";
import VISCOSIDADES_FIXTURE from "@/data/viscosidades";

export interface Viscosidad {
  id_viscosidad: number;
  descripcion: string;
}

async function fetchViscosidades(): Promise<Viscosidad[]> {
  const res = await fetch(`${API_BASE}/web/viscosidades`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Fetch error ${res.status}`);
  return (await res.json()).data;
}

export function useViscosidades() {
  const query = useQuery({
    queryKey: ["viscosidades"],
    queryFn: fetchViscosidades,
    retry: 1,
  });

  return {
    viscosidades: query.data ?? VISCOSIDADES_FIXTURE,
    loading: query.isLoading,
    error: query.isError ? "Error al cargar viscosidades" : null,
  };
}
