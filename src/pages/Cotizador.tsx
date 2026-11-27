import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import {
  Wrench,
  Car,
  Search,
  CheckCircle2,
  Loader2,
  AlertCircle,
  RefreshCw,
  X,
  ChevronDown,
  Calculator,
  ClipboardList,
  MessageCircle,
  Cog,
  Droplets,
  Wind,
  Fuel,
  Filter,
  Tag,
  Beaker,
  Package,
  PackageCheck,
  ListChecks,
  Percent,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import QuotationModal from "@/components/QuotationModal";
import type { QuotationData } from "@/lib/quotationCanvas";
import { useArticulos } from "@/hooks/useArticulos";
import { useMarcas } from "@/hooks/useMarcas";
import { computeRankBadges } from "@/lib/salesRanking";
import type { RankBadge } from "@/lib/salesRanking";
import { API_BASE, DESCUENTO_PORCENTAJE, WHATSAPP_NUMBER } from "@/lib/config";


// CORS Proxy para desarrollo (comentar en producción)
const CORS_PROXY = "https://cors-anywhere.herokuapp.com/";
const USE_CORS_PROXY = false; // Cambiar a true si hay problemas CORS

const BASE_URL = `${API_BASE}/josegalvez/paginaweb`;
const getProxiedUrl = (url: string) =>
  USE_CORS_PROXY ? `${CORS_PROXY}${url}` : url;

const MODELOS_ENDPOINT = getProxiedUrl(`${BASE_URL}/cotizaModelos`);
const VISCOSIDADES_ENDPOINT = getProxiedUrl(`${BASE_URL}/viscosidades`);
const MARCAS_ENDPOINT = getProxiedUrl(`${BASE_URL}/cotizaMarcas`);
const ACEITES_ENDPOINT = getProxiedUrl(`${BASE_URL}/aceites`);
const FILTRO_ACEITE_ENDPOINT = getProxiedUrl(`${BASE_URL}/filtroaceite`);
const FILTRO_AIRE_ENDPOINT = getProxiedUrl(`${BASE_URL}/filtroaire`);
const FILTRO_COMBUSTIBLE_ENDPOINT = getProxiedUrl(`${BASE_URL}/filtrocombustible`);
const FILTRO_CAJA_ENDPOINT = getProxiedUrl(`${BASE_URL}/filtrocaja`);
const COTIZACION_ENDPOINT = getProxiedUrl(BASE_URL);

type ApiModelo = { modelo: string | null };
type ApiResponse = { items: ApiModelo[] };
type ApiViscosidad = {
  id_viscosidad: number;
  descripcion: string;
  motor_caja: string;
};
type ViscosidadesResponse = { items: ApiViscosidad[] };
type ApiMarca = {
  aceite: string;
  id_marca: number;
  valoracion?: number | null;
};
type MarcasResponse = { items: ApiMarca[] };
type ApiAceite = {
  articulo: string;
  id_articulo: number;
  cantidad_vendida?: number;
  valoracion?: number | null;
};
type AceitesResponse = { items: ApiAceite[] };

type ApiFiltroAceite = {
  descripcion: string;
  id_marca: number;
  id_articulo?: number;
  cantidad_vendida?: number;
  valoracion?: number | null;
};
type FiltroAceiteResponse = { items: ApiFiltroAceite[] };
type ApiFiltroAire = {
  descripcion: string;
  id_marca: number;
  id_articulo?: number;
  cantidad_vendida?: number;
  valoracion?: number | null;
};
type FiltroAireResponse = { items: ApiFiltroAire[] };
type ApiFiltroCombustible = {
  descripcion: string;
  id_marca: number;
  id_articulo?: number;
  cantidad_vendida?: number;
  valoracion?: number | null;
};
type FiltroCombustibleResponse = { items: ApiFiltroCombustible[] };
type ApiFiltroCaja = {
  descripcion: string;
  id_marca: number;
  id_articulo?: number;
  cantidad_vendida?: number;
  valoracion?: number | null;
};
type FiltroCajaResponse = { items: ApiFiltroCaja[] };

type TipoServicio = "motor" | "caja";
type Existencia = "stock" | "todos";

type CotizacionAPIResponse = {
  resultado?: {
    aceites: Array<{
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
    }>;
    filtros: {
      aceite?: { id: number; idArticulo?: number; nombre: string; precio: number; valoracion?: number | null; rankBadge?: RankBadge; imagen?: any };
      aire?: { id: number; idArticulo?: number; nombre: string; precio: number; valoracion?: number | null; rankBadge?: RankBadge; imagen?: any };
      combustible?: { id: number; idArticulo?: number; nombre: string; precio: number; valoracion?: number | null; rankBadge?: RankBadge; imagen?: any };
      caja?: { id: number; idArticulo?: number; nombre: string; precio: number; valoracion?: number | null; rankBadge?: RankBadge; imagen?: any };
    };
    totales: {
      sinDescuento: number;
      conDescuento: number;
      porcentajeDescuento: number;
    };
  };
};

type RawCotizacionItem = {
  articulo: string;
  descripcion: string;
  viscosidad: string;
  total_aceite: number;
  cod_unidad_medida: string;
  modelo: string;
  filtro_caja: number;
  filtro_aceite: number;
  filtro_aire: number;
  filtro_combustible: number;
  total: string;
  total_descuento: number;
  cantidad: string;
  id_articulo: number;
  stock: number;
  descuento: string;
};

type RawCotizacionResponse = { items: RawCotizacionItem[] };

const parseMonto = (s: string | number): number => {
  if (typeof s === "number") return s;
  return Number(String(s).replace(/[^\d-]/g, "")) || 0;
};

const listaNombres = (nombres: string[]) => (
  <ul className="mt-1 list-disc pl-4">
    {nombres.map((n) => (
      <li key={n}>{n}</li>
    ))}
  </ul>
);

const VACIO: never[] = [];

const fmtGs = (n: number) => `Gs. ${new Intl.NumberFormat("es-PY").format(Math.round(n))}`;

// Un litro son ~0,264 galones (1 galón = 3,785 litros). Solo para mostrar la equivalencia.
const LITROS_POR_GALON = 3.785;
const fmtEquiv = (n: number) => new Intl.NumberFormat("es-PY", { maximumFractionDigits: 2 }).format(n);

// Sigue la paginación de ORDS (next.$ref), igual que los hooks de src/hooks/.
async function fetchItems<T>(url: string): Promise<T[]> {
  const all: T[] = [];
  let next: string | null = url;
  while (next) {
    const res = await fetch(next, { headers: { Accept: "application/json" }, redirect: "follow" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json().catch(() => ({}));
    all.push(...(data.items || []));
    next = data.next?.$ref ?? null;
  }
  return all;
}

function useFiltrosModelo<T>(endpoint: string, clave: string, modelo: string | null) {
  return useQuery<T[]>({
    queryKey: ["cotizador", clave, modelo],
    queryFn: () => fetchItems<T>(`${endpoint}/${encodeURIComponent(modelo as string)}`),
    enabled: !!modelo,
    retry: 1,
  });
}

// Lo que se guarda en sessionStorage para volver donde se estaba: SOLO selecciones
// (ids, cantidades, tipo y existencia), nunca precios.
const CLAVE_SESION = "lubrimec_cotizador";
type FiltrosGuardados = Partial<Record<"aceite" | "aire" | "combustible" | "caja", number | null>>;
type Guardado = {
  modelo: string;
  tipoServicio: TipoServicio;
  existencia: Existencia;
  viscosidadId: number | null;
  marcaId: number | null;
  aceites: number[];
  filtros: FiltrosGuardados;
  litros: string;
  galones: string;
};
// Lo que falta aplicar de lo guardado; cada paso se consume cuando llegan sus datos.
type Pendiente = {
  modelo?: string;
  tipoServicio?: TipoServicio;
  existencia?: Existencia;
  litros?: string;
  galones?: string;
  viscosidadId?: number | null;
  marcaId?: number | null;
  aceites?: number[];
  filtros: FiltrosGuardados;
};

function leerGuardado(): Pendiente | null {
  try {
    const raw = sessionStorage.getItem(CLAVE_SESION);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d.modelo !== "string" || !d.modelo) return null;
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    const cant = (v: unknown, def: string) => (typeof v === "string" && /^\d*\.?\d*$/.test(v) ? v : def);
    const filtros: FiltrosGuardados = {};
    for (const k of ["aceite", "aire", "combustible", "caja"] as const) {
      if (d.filtros && k in d.filtros) filtros[k] = num(d.filtros[k]);
    }
    return {
      modelo: d.modelo,
      tipoServicio: d.tipoServicio === "caja" ? "caja" : "motor",
      existencia: d.existencia === "todos" ? "todos" : "stock",
      litros: cant(d.litros, "4"),
      galones: cant(d.galones, "1"),
      viscosidadId: num(d.viscosidadId),
      marcaId: num(d.marcaId),
      aceites: Array.isArray(d.aceites) ? d.aceites.filter((n: unknown) => typeof n === "number") : [],
      filtros,
    };
  } catch {
    return null;
  }
}

// En celular, al completar un paso se lleva la vista al siguiente. Con
// prefers-reduced-motion: reduce el desplazamiento es instantáneo.
function irAlPaso(id: string) {
  if (typeof window === "undefined" || !window.matchMedia("(max-width: 767px)").matches) return;
  const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.setTimeout(() => {
    document.getElementById(id)?.scrollIntoView?.({ behavior: reducir ? "auto" : "smooth", block: "start" });
  }, 150);
}

// Estado de error de una carga: se distingue del "no hay resultados", con reintento y WhatsApp.
function ErrorCarga({
  titulo,
  consulta,
  onRetry,
  reintentando,
}: {
  titulo: string;
  consulta: string;
  onRetry: () => void;
  reintentando?: boolean;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-6 text-center"
    >
      <AlertCircle className="mb-2 h-7 w-7 text-destructive" />
      <p className="mb-1 text-sm font-semibold text-foreground">{titulo}</p>
      <p className="mb-4 text-xs text-muted-foreground">
        Revisá tu conexión e intentá de nuevo, o consultanos por WhatsApp.
      </p>
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        <button
          type="button"
          onClick={onRetry}
          disabled={reintentando}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${reintentando ? "animate-spin" : ""}`} /> Reintentar
        </button>
        <a
          href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(consulta)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-whatsapp px-4 text-sm font-semibold text-whatsapp-foreground transition hover:bg-whatsapp/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <MessageCircle className="h-4 w-4" /> Consultá por WhatsApp
        </a>
      </div>
    </div>
  );
}

function CampoCantidad({
  id,
  label,
  value,
  onChange,
  ayuda,
  equivalencia,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  ayuda: string;
  equivalencia?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-xs font-semibold text-foreground">
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min="0"
        step="0.1"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={`${id}-ayuda`}
        className="w-full min-h-11 bg-card border-2 border-border rounded-xl py-3 px-4 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus:border-primary transition [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <p id={`${id}-ayuda`} className="mt-1.5 text-xs text-muted-foreground">
        {ayuda}
        {equivalencia && <span className="font-semibold text-foreground"> · {equivalencia}</span>}
      </p>
    </div>
  );
}

export default function Cotizador() {
  const { articulos: catalogoArticulos } = useArticulos();
  const { marcas: marcasCatalogo } = useMarcas();
  const precioBrutoPorId = useMemo(
    () => new Map(catalogoArticulos.map((a) => [a.id_articulo, a.precio ?? null])),
    [catalogoArticulos]
  );
  const stockPorId = useMemo(
    () =>
      new Map(
        catalogoArticulos.map((a) => [
          a.id_articulo,
          { stock: a.stock ?? 0, unidad: ((a as any).cod_unidad_medida as string) ?? "" },
        ])
      ),
    [catalogoArticulos]
  );

  // Filtra aceites cuyo stock cubra la cantidad pedida según su unidad (LT→litros, GAL→galones)
  const filtrarPorStock = (id: number) => {
    if (existencia === "todos") return true; // mostrar todos, sin controlar cantidades
    const info = stockPorId.get(id);
    if (!info) return true; // sin dato de catálogo, no filtrar
    const litros = parseFloat(cantidadLitros || "0") || 0;
    const galones = parseFloat(cantidadGalones || "0") || 0;
    const requerido = info.unidad === "GAL" ? galones : litros;
    return info.stock >= requerido;
  };

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activo, setActivo] = useState(-1);
  const [selected, setSelected] = useState<string | null>(null);
  const [tipoServicio, setTipoServicio] = useState<TipoServicio>("motor");
  const [selectedViscosidad, setSelectedViscosidad] = useState<number | null>(
    null
  );
  const [existencia, setExistencia] = useState<Existencia>("stock");
  const [selectedMarca, setSelectedMarca] = useState<number | null>(null);
  const [selectedAceites, setSelectedAceites] = useState<number[]>([]);
  const [selectedFiltro, setSelectedFiltro] = useState<number | null>(null);
  const [selectedFiltroAire, setSelectedFiltroAire] = useState<number | null>(
    null
  );
  const [selectedFiltroCombustible, setSelectedFiltroCombustible] = useState<
    number | null
  >(null);
  const [selectedFiltroCaja, setSelectedFiltroCaja] = useState<number | null>(
    null
  );
  const [cantidadLitros, setCantidadLitros] = useState<string>("4");
  const [cantidadGalones, setCantidadGalones] = useState<string>("1");
  const [showQuotationModal, setShowQuotationModal] = useState(false);
  const [cotizacionAPI, setCotizacionAPI] = useState<CotizacionAPIResponse | null>(null);
  const [rawCotizacionItems, setRawCotizacionItems] = useState<RawCotizacionItem[]>([]);
  const [loadingCotizacion, setLoadingCotizacion] = useState(false);
  const [quotationDataForModal, setQuotationDataForModal] = useState<QuotationData | null>(null);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Lo elegido en la visita anterior (sessionStorage). Se aplica a medida que llegan los
  // datos: lo que ya no exista en la API se descarta sin romper nada.
  const pendienteRef = useRef<Pendiente | null | undefined>(undefined);
  if (pendienteRef.current === undefined) pendienteRef.current = leerGuardado();
  const hayPendiente = () => {
    const g = pendienteRef.current;
    return (
      !!g &&
      (g.modelo != null ||
        g.marcaId != null ||
        (g.aceites?.length ?? 0) > 0 ||
        Object.keys(g.filtros).length > 0)
    );
  };
  // Cuando el cliente toca algo mientras se restaura, manda lo que toca.
  const descartarPendiente = () => {
    pendienteRef.current = null;
  };

  // --- Datos remotos (React Query; el QueryClient ya fija staleTime y no refetch al enfocar) ---
  const modelosQ = useQuery<string[]>({
    queryKey: ["cotizador", "modelos"],
    queryFn: async () =>
      (await fetchItems<ApiModelo>(MODELOS_ENDPOINT))
        .map((i) => i.modelo)
        .filter((m): m is string => !!m && m.trim().length > 0)
        .map((m) => m.trim())
        .sort((a, b) => a.localeCompare(b, "es")),
    retry: 1,
  });
  const viscQ = useQuery<ApiViscosidad[]>({
    queryKey: ["cotizador", "viscosidades"],
    queryFn: () => fetchItems<ApiViscosidad>(VISCOSIDADES_ENDPOINT),
    retry: 1,
  });
  const modelos: string[] = modelosQ.data ?? VACIO;
  const viscosidades: ApiViscosidad[] = viscQ.data ?? VACIO;
  const loading = modelosQ.isLoading;
  const error = modelosQ.isError ? "No se pudo conectar con el servidor." : null;
  const viscosidadesLoading = viscQ.isLoading;

  const viscosidadDesc =
    viscosidades.find((v) => v.id_viscosidad === selectedViscosidad)?.descripcion ?? null;
  const existenciaParam = existencia === "stock" ? 1 : 0;
  const marcasQ = useQuery<ApiMarca[]>({
    queryKey: ["cotizador", "marcas", existenciaParam, viscosidadDesc],
    queryFn: () => fetchItems<ApiMarca>(`${MARCAS_ENDPOINT}/${existenciaParam}/${viscosidadDesc}`),
    enabled: !!viscosidadDesc,
    retry: 1,
  });
  const aceitesQ = useQuery<ApiAceite[]>({
    queryKey: ["cotizador", "aceites", existenciaParam, viscosidadDesc, selectedMarca],
    queryFn: () =>
      fetchItems<ApiAceite>(`${ACEITES_ENDPOINT}/${existenciaParam}/${viscosidadDesc}/${selectedMarca}`),
    enabled: !!viscosidadDesc && !!selectedMarca,
    retry: 1,
  });
  const marcas: ApiMarca[] = marcasQ.data ?? VACIO;
  const aceites: ApiAceite[] = selectedMarca ? (aceitesQ.data ?? VACIO) : VACIO;
  const marcasLoading = marcasQ.isLoading;
  const aceitesLoading = aceitesQ.isLoading;

  const filtrosAceiteQ = useFiltrosModelo<ApiFiltroAceite>(FILTRO_ACEITE_ENDPOINT, "filtroaceite", selected);
  const filtrosAireQ = useFiltrosModelo<ApiFiltroAire>(FILTRO_AIRE_ENDPOINT, "filtroaire", selected);
  const filtrosCombustibleQ = useFiltrosModelo<ApiFiltroCombustible>(
    FILTRO_COMBUSTIBLE_ENDPOINT,
    "filtrocombustible",
    selected
  );
  const filtrosCajaQ = useFiltrosModelo<ApiFiltroCaja>(FILTRO_CAJA_ENDPOINT, "filtrocaja", selected);
  const filtrosAceite: ApiFiltroAceite[] = filtrosAceiteQ.data ?? VACIO;
  const filtrosAire: ApiFiltroAire[] = filtrosAireQ.data ?? VACIO;
  const filtrosCombustible: ApiFiltroCombustible[] = filtrosCombustibleQ.data ?? VACIO;
  const filtrosCaja: ApiFiltroCaja[] = filtrosCajaQ.data ?? VACIO;
  const filtrosLoading = filtrosAceiteQ.isLoading;
  const filtrosAireLoading = filtrosAireQ.isLoading;
  const filtrosCombustibleLoading = filtrosCombustibleQ.isLoading;
  const filtrosCajaLoading = filtrosCajaQ.isLoading;

  const fetchModelos = () => modelosQ.refetch();

  // Restaurar la selección guardada cuando llegan modelos y viscosidades.
  useEffect(() => {
    const g = pendienteRef.current;
    if (!g || g.modelo == null || !modelosQ.data || !viscQ.data) return;
    const modelo = g.modelo;
    g.modelo = undefined;
    if (!modelosQ.data.includes(modelo)) {
      pendienteRef.current = null;
      return;
    }
    const tipo = g.tipoServicio ?? "motor";
    setSelected(modelo);
    setQuery(modelo);
    setTipoServicio(tipo);
    setExistencia(g.existencia ?? "stock");
    setCantidadLitros(g.litros ?? "4");
    setCantidadGalones(g.galones ?? "1");
    const visc = viscQ.data.find(
      (v) => v.id_viscosidad === g.viscosidadId && v.motor_caja === (tipo === "motor" ? "M" : "C")
    );
    if (visc) {
      setSelectedViscosidad(visc.id_viscosidad);
    } else {
      g.marcaId = undefined;
      g.aceites = undefined;
    }
  }, [modelosQ.data, viscQ.data]);

  // ...marca, cuando llegan las marcas de esa viscosidad
  useEffect(() => {
    const g = pendienteRef.current;
    if (!g || g.marcaId == null || !marcasQ.data) return;
    const id = g.marcaId;
    g.marcaId = undefined;
    if (marcasQ.data.some((m) => m.id_marca === id)) setSelectedMarca(id);
    else g.aceites = undefined;
  }, [marcasQ.data]);

  // ...y productos, cuando llegan los aceites de esa marca
  useEffect(() => {
    const g = pendienteRef.current;
    if (!g?.aceites || !aceitesQ.data || !selectedMarca) return;
    const ids = g.aceites.filter((id) => aceitesQ.data!.some((a) => a.id_articulo === id));
    g.aceites = undefined;
    if (ids.length > 0) setSelectedAceites(ids);
  }, [aceitesQ.data, selectedMarca]);

  // Filtros: al llegar los de un modelo se elige el primero por defecto (o lo restaurado).
  const filtroPorDefecto = (
    clave: keyof Pendiente["filtros"],
    items: Array<{ id_marca: number }> | undefined,
    set: (v: number | null) => void
  ) => {
    if (!items) return;
    let next: number | null = items[0]?.id_marca ?? null;
    const g = pendienteRef.current;
    if (g && clave in g.filtros) {
      const guardado = g.filtros[clave];
      if (guardado === null || items.some((f) => f.id_marca === guardado)) next = guardado ?? null;
      delete g.filtros[clave];
    }
    set(next);
  };
  useEffect(() => filtroPorDefecto("aceite", filtrosAceiteQ.data, setSelectedFiltro), [filtrosAceiteQ.data]);
  useEffect(() => filtroPorDefecto("aire", filtrosAireQ.data, setSelectedFiltroAire), [filtrosAireQ.data]);
  useEffect(
    () => filtroPorDefecto("combustible", filtrosCombustibleQ.data, setSelectedFiltroCombustible),
    [filtrosCombustibleQ.data]
  );
  useEffect(() => filtroPorDefecto("caja", filtrosCajaQ.data, setSelectedFiltroCaja), [filtrosCajaQ.data]);

  // Guardar SOLO las selecciones (ids y cantidades, nunca precios) para volver donde se estaba.
  useEffect(() => {
    if (hayPendiente()) return;
    try {
      if (!selected) {
        sessionStorage.removeItem(CLAVE_SESION);
        return;
      }
      const guardado: Guardado = {
        modelo: selected,
        tipoServicio,
        existencia,
        viscosidadId: selectedViscosidad,
        marcaId: selectedMarca,
        aceites: selectedAceites,
        filtros: {
          aceite: selectedFiltro,
          aire: selectedFiltroAire,
          combustible: selectedFiltroCombustible,
          caja: selectedFiltroCaja,
        },
        litros: cantidadLitros,
        galones: cantidadGalones,
      };
      sessionStorage.setItem(CLAVE_SESION, JSON.stringify(guardado));
    } catch {
      /* sessionStorage no disponible (modo privado): se sigue sin guardar */
    }
  }, [
    selected,
    tipoServicio,
    existencia,
    selectedViscosidad,
    selectedMarca,
    selectedAceites,
    selectedFiltro,
    selectedFiltroAire,
    selectedFiltroCombustible,
    selectedFiltroCaja,
    cantidadLitros,
    cantidadGalones,
  ]);

  // Cierra el dropdown al hacer click afuera
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return modelos;
    return modelos.filter((m) => m.toLowerCase().includes(q));
  }, [modelos, query]);

  const filteredViscosidades = useMemo(() => {
    const filterValue = tipoServicio === "motor" ? "M" : "C";
    return viscosidades.filter((v) => v.motor_caja === filterValue);
  }, [viscosidades, tipoServicio]);

  // Valoración por id_marca (del catálogo de marcas)
  const valoracionPorMarca = useMemo(
    () => new Map(marcasCatalogo.map((m) => [m.id_marca, m.valoracion ?? null])),
    [marcasCatalogo]
  );

  // Valoración de la marca de aceite seleccionada
  const valoracionMarcaSel = useMemo(() => {
    if (!selectedMarca) return null;
    const m = marcas.find((x) => x.id_marca === selectedMarca);
    return m?.valoracion ?? valoracionPorMarca.get(selectedMarca) ?? null;
  }, [selectedMarca, marcas, valoracionPorMarca]);

  // Construir datos para el modal
  const quotationData: QuotationData | null = useMemo(() => {
    if (!selected || selectedAceites.length === 0) return null;

    const items = rawCotizacionItems.map((it) => ({
      id: it.id_articulo,
      nombre: it.articulo.replace(/-\d+$/, "").trim(),
      modelo: it.modelo,
      precioAceite: it.total_aceite,
      filtroAceite: it.filtro_aceite || undefined,
      filtroAire: it.filtro_aire || undefined,
      filtroCombustible: it.filtro_combustible || undefined,
      filtroCaja: it.filtro_caja || undefined,
      total: parseMonto(it.total),
      descuentoMonto: parseMonto(it.descuento),
      totalConDescuento: it.total_descuento,
      imagenUrl: `${BASE_URL}/articulosimg/${it.id_articulo}`,
      cantidad_vendida: aceites.find((a) => a.id_articulo === it.id_articulo)?.cantidad_vendida,
    }));

    return {
      modelo: selected,
      tipoServicio,
      viscosidad:
        filteredViscosidades.find((v) => v.id_viscosidad === selectedViscosidad)
          ?.descripcion || "",
      marca: marcas.find((m) => m.id_marca === selectedMarca)?.aceite || "",
      aceites: aceites
        .filter((a) => selectedAceites.includes(a.id_articulo))
        .map((a) => a.articulo),
      filtros: {
        aceite: filtrosAceite.find((f) => f.id_marca === selectedFiltro)
          ?.descripcion,
        aire: filtrosAire.find((f) => f.id_marca === selectedFiltroAire)
          ?.descripcion,
        combustible: filtrosCombustible.find(
          (f) => f.id_marca === selectedFiltroCombustible
        )?.descripcion,
        caja: filtrosCaja.find((f) => f.id_marca === selectedFiltroCaja)
          ?.descripcion,
      },
      descuento: DESCUENTO_PORCENTAJE,
      items: rawCotizacionItems.length > 0 ? items : undefined,
    };
  }, [
    selected,
    selectedAceites,
    tipoServicio,
    filteredViscosidades,
    selectedViscosidad,
    marcas,
    selectedMarca,
    aceites,
    filtrosAceite,
    selectedFiltro,
    filtrosAire,
    selectedFiltroAire,
    filtrosCombustible,
    selectedFiltroCombustible,
    filtrosCaja,
    selectedFiltroCaja,
    rawCotizacionItems,
  ]);


  const toggleAceite = (id: number) => {
    setSelectedAceites((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );
  };


  const fetchCotizacionAPI = async () => {
    // Validaciones previas
    if (!selected) {
      toast.error("Seleccioná un modelo");
      return;
    }
    if (selectedAceites.length === 0) {
      toast.error("Seleccioná al menos un producto");
      return;
    }
    if (!selectedViscosidad) {
      toast.error("Seleccioná una viscosidad");
      return;
    }
    if (!selectedMarca) {
      toast.error("Seleccioná una marca");
      return;
    }

    setLoadingCotizacion(true);
    // Alias del state (se sombrea más abajo por un const local llamado "aceites")
    const aceitesDisponibles = aceites;
    try {
      const viscosidadDesc = filteredViscosidades.find(
        (v) => v.id_viscosidad === selectedViscosidad
      )?.descripcion || "";

      // Convertir tipoServicio a formato Oracle: 'motor' → 'M', 'caja' → 'C'
      const tipoServicioOracle = tipoServicio === "motor" ? "M" : "C";
      const existenciaParam = existencia === "stock" ? "1" : "0";
      const idAceitesParam = selectedAceites.join(",");
      const litrosParam = cantidadLitros || "4";
      const galonesParam = cantidadGalones || "1";
      const descuentoParam = DESCUENTO_PORCENTAJE;

      // El endpoint matchea el modelo CON espacios (igual que los endpoints de filtros)
      const modeloParam = selected;

      // Orden del endpoint:
      // /:idMarcaFiltroCombustible/:modelo/:cantidadGalon/:cantidadLitros/:idMarcaFiltroCaja/:idMarcaFiltroAire/:existencia/:tipoServicio/:idAceites/:viscosidad/:idMarcaFiltroAceite/:descuento
      const pathParams = `${selectedFiltroCombustible || "0"}/${encodeURIComponent(modeloParam)}/${galonesParam}/${litrosParam}/${selectedFiltroCaja || "0"}/${selectedFiltroAire || "0"}/${existenciaParam}/${tipoServicioOracle}/${encodeURIComponent(idAceitesParam)}/${encodeURIComponent(viscosidadDesc)}/${selectedFiltro || "0"}/${descuentoParam}`;

      const url = `${COTIZACION_ENDPOINT}/cotizacion/${pathParams}`;

      // Realizar solicitud con timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 segundos timeout

      const res = await fetch(url, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        const err = new Error(`HTTP ${res.status}: ${res.statusText}`);
        (err as Error & { status?: number }).status = res.status;
        throw err;
      }

      const raw: RawCotizacionResponse = await res.json();

      // Detectar aceites seleccionados que la API no pudo cotizar (sin precio/stock cargado)
      const idsDevueltos = (raw.items || []).map((it) => it.id_articulo);
      const idsFaltantes = selectedAceites.filter((id) => !idsDevueltos.includes(id));

      if (!raw.items || raw.items.length === 0) {
        throw new Error("Respuesta sin datos de cotización");
      }

      // Si algunos (pero no todos) se cotizaron, avisar cuáles quedaron fuera
      if (idsFaltantes.length > 0) {
        const nombresFaltantes = aceitesDisponibles
          .filter((a) => idsFaltantes.includes(a.id_articulo))
          .map((a) => a.articulo.replace(/-\d+$/, "").trim());
        toast.warning("Algunos productos no se pudieron cotizar", {
          description: (
            <>
              {nombresFaltantes.length > 0
                ? listaNombres(nombresFaltantes)
                : <p>IDs: {idsFaltantes.join(", ")}</p>}
              <p className="mt-1">
                No tienen precio o stock cargado para este modelo. El resto se cotizó normalmente.
              </p>
            </>
          ),
          duration: 10000,
        });
      }

      const first = raw.items[0];

      const aceitesCotizados = raw.items.map((it) => {
        const totalLista = parseMonto(it.total);
        const aceiteSrc = aceitesDisponibles.find((a) => a.id_articulo === it.id_articulo);
        return {
          id: it.id_articulo,
          nombre: it.articulo.replace(/-\d+$/, "").trim(),
          // Precio del aceite solo (lista). El descuento fijo (DESCUENTO_PORCENTAJE) se aplica en el front.
          precioBase: it.total_aceite,
          precioDescuento: descuentoParam > 0 ? it.total_aceite * (1 - descuentoParam / 100) : it.total_aceite,
          // Total del item con filtros: lista (it.total) y con descuento calculado en el front.
          totalLista,
          totalDescuento: descuentoParam > 0 ? totalLista * (1 - descuentoParam / 100) : parseMonto(it.total_descuento),
          stock: it.stock,
          unidad: it.cod_unidad_medida,
          valoracion: aceiteSrc?.valoracion ?? valoracionMarcaSel,
        };
      });

      const filtros: NonNullable<CotizacionAPIResponse["resultado"]>["filtros"] = {};
      if (tipoServicioOracle === "M") {
        if (first.filtro_aceite > 0 && selectedFiltro) {
          const f = filtrosAceite.find((x) => x.id_marca === selectedFiltro);
          filtros.aceite = { id: selectedFiltro, idArticulo: f?.id_articulo, nombre: f?.descripcion || "Filtro de aceite", precio: first.filtro_aceite, valoracion: f?.valoracion ?? valoracionPorMarca.get(selectedFiltro) ?? null, rankBadge: computeRankBadges(filtrosAceite.map(x => ({ id_articulo: x.id_marca, cantidad_vendida: x.cantidad_vendida }))).get(selectedFiltro) };
        }
        if (first.filtro_aire > 0 && selectedFiltroAire) {
          const f = filtrosAire.find((x) => x.id_marca === selectedFiltroAire);
          filtros.aire = { id: selectedFiltroAire, idArticulo: f?.id_articulo, nombre: f?.descripcion || "Filtro de aire", precio: first.filtro_aire, valoracion: f?.valoracion ?? valoracionPorMarca.get(selectedFiltroAire) ?? null, rankBadge: computeRankBadges(filtrosAire.map(x => ({ id_articulo: x.id_marca, cantidad_vendida: x.cantidad_vendida }))).get(selectedFiltroAire) };
        }
        if (first.filtro_combustible > 0 && selectedFiltroCombustible) {
          const f = filtrosCombustible.find((x) => x.id_marca === selectedFiltroCombustible);
          filtros.combustible = { id: selectedFiltroCombustible, idArticulo: f?.id_articulo, nombre: f?.descripcion || "Filtro de combustible", precio: first.filtro_combustible, valoracion: f?.valoracion ?? valoracionPorMarca.get(selectedFiltroCombustible) ?? null, rankBadge: computeRankBadges(filtrosCombustible.map(x => ({ id_articulo: x.id_marca, cantidad_vendida: x.cantidad_vendida }))).get(selectedFiltroCombustible) };
        }
      } else if (tipoServicioOracle === "C") {
        if (first.filtro_caja > 0 && selectedFiltroCaja) {
          const f = filtrosCaja.find((x) => x.id_marca === selectedFiltroCaja);
          filtros.caja = { id: selectedFiltroCaja, idArticulo: f?.id_articulo, nombre: f?.descripcion || "Filtro de caja", precio: first.filtro_caja, valoracion: f?.valoracion ?? valoracionPorMarca.get(selectedFiltroCaja) ?? null, rankBadge: computeRankBadges(filtrosCaja.map(x => ({ id_articulo: x.id_marca, cantidad_vendida: x.cantidad_vendida }))).get(selectedFiltroCaja) };
        }
      }

      const aceitesSum = raw.items.reduce((s, it) => s + (it.total_aceite || 0), 0);
      const filtrosSum =
        (filtros.aceite?.precio || 0) +
        (filtros.aire?.precio || 0) +
        (filtros.combustible?.precio || 0) +
        (filtros.caja?.precio || 0);
      const sinDescuento = aceitesSum + filtrosSum;
      const conDescuento = descuentoParam > 0
        ? Math.round(sinDescuento * (1 - descuentoParam / 100))
        : raw.items.reduce((s, it) => s + parseMonto(it.total_descuento), 0) + filtrosSum;

      const data: CotizacionAPIResponse = {
        resultado: {
          aceites: aceitesCotizados,
          filtros,
          totales: {
            sinDescuento,
            conDescuento,
            porcentajeDescuento: descuentoParam,
          },
        },
      };

      setRawCotizacionItems(raw.items);
      setCotizacionAPI(data);

      // Construir quotationData con items aquí para asegurar que tengan datos
      const marcaSeleccionada = marcas.find(m => m.id_marca === selectedMarca);
      const valoracionMarca = marcaSeleccionada
        ? (marcaSeleccionada.valoracion ?? marcasCatalogo.find(mc => mc.id_marca === marcaSeleccionada.id_marca)?.valoracion ?? null)
        : null;

      // Badge de ranking de aceites calculado con el grupo COMPLETO (no solo lo cotizado)
      const aceiteBadges = computeRankBadges(aceitesDisponibles);

      const quotationDataWithItems: QuotationData = {
        modelo: selected!,
        tipoServicio,
        viscosidad: filteredViscosidades.find(v => v.id_viscosidad === selectedViscosidad)?.descripcion || "",
        marca: marcaSeleccionada?.aceite || "",
        valoracion_marca: valoracionMarca,
        aceites: raw.items.map(it => it.articulo.replace(/-\d+$/, "").trim()),
        filtros: {
          aceite: filtrosAceite.find((f) => f.id_marca === selectedFiltro)?.descripcion,
          aire: filtrosAire.find((f) => f.id_marca === selectedFiltroAire)?.descripcion,
          combustible: filtrosCombustible.find((f) => f.id_marca === selectedFiltroCombustible)?.descripcion,
          caja: filtrosCaja.find((f) => f.id_marca === selectedFiltroCaja)?.descripcion,
        },
        descuento: descuentoParam,
        items: raw.items.map((it) => {
          const aceiteSrc = aceitesDisponibles.find((a) => a.id_articulo === it.id_articulo);
          return {
            id: it.id_articulo,
            nombre: it.articulo.replace(/-\d+$/, "").trim(),
            modelo: it.modelo,
            viscosidad: it.viscosidad,
            precioAceite: it.total_aceite,
            filtroAceite: it.filtro_aceite || undefined,
            filtroAire: it.filtro_aire || undefined,
            filtroCombustible: it.filtro_combustible || undefined,
            filtroCaja: it.filtro_caja || undefined,
            total: parseMonto(it.total),
            descuentoMonto: parseMonto(it.descuento),
            totalConDescuento: it.total_descuento,
            imagenUrl: `${BASE_URL}/articulosimg/${it.id_articulo}`,
            cantidad_vendida: aceiteSrc?.cantidad_vendida,
            valoracion: aceiteSrc?.valoracion ?? valoracionMarca,
            rankBadge: aceiteBadges.get(it.id_articulo),
          };
        }),
      };

      setQuotationDataForModal(quotationDataWithItems);
      setShowQuotationModal(true);
    } catch (e) {
      let titulo = "No se pudo generar la cotización";
      let detalle: ReactNode = "Intentá nuevamente.";

      if (e instanceof TypeError && e.message === "Failed to fetch") {
        titulo = "No se pudo conectar con el servidor";
        detalle = "Verificá tu conexión e intentá de nuevo.";
      } else if (e instanceof Error) {
        const status = (e as Error & { status?: number }).status;
        if (e.name === "AbortError") {
          titulo = "La solicitud tardó demasiado";
        } else if (status === 404) {
          // El endpoint de cotización no encontró resultado para esta combinación.
          titulo = "No encontramos una cotización para esa combinación";
          detalle = "Revisá el modelo, la viscosidad, la marca y los filtros seleccionados.";
        } else if (status && status >= 500) {
          titulo = "El servidor tuvo un problema";
          detalle = "Intentá de nuevo en unos minutos.";
        } else if (e.message === "Respuesta sin datos de cotización") {
          const nombres = aceites
            .filter((a) => selectedAceites.includes(a.id_articulo))
            .map((a) => a.articulo.replace(/-\d+$/, "").trim());
          titulo = "No se pudo cotizar alguno de los productos seleccionados";
          detalle = (
            <>
              {nombres.length > 0 && listaNombres(nombres)}
              <p className="mt-1">
                Probá deseleccionando uno por uno para identificar cuál no tiene precio cargado, o elegí otro producto.
              </p>
            </>
          );
        }
      }

      console.error("❌ ERROR OBTENIENDO COTIZACIÓN:", e);
      toast.error(titulo, { description: detalle, duration: 10000 });
    } finally {
      setLoadingCotizacion(false);
    }
  };

  const listaAbierta = open && !loading && !error;

  // Mantiene visible la opción activa al moverse con las flechas
  useEffect(() => {
    if (activo >= 0) {
      document.getElementById(`cotizador-modelo-${activo}`)?.scrollIntoView?.({ block: "nearest" });
    }
  }, [activo]);

  const handleSelect = (modelo: string) => {
    descartarPendiente();
    if (modelo !== selected) {
      // Otro modelo lleva otros filtros: sin esto, mientras cargan (o si falla la
      // carga) la cotización viajaría con los filtros del modelo anterior.
      setSelectedFiltro(null);
      setSelectedFiltroAire(null);
      setSelectedFiltroCombustible(null);
      setSelectedFiltroCaja(null);
    }
    setSelected(modelo);
    setQuery(modelo);
    setOpen(false);
    setActivo(-1);
    irAlPaso("paso-tipo");
  };

  const handleKeyDownModelo = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (loading || error) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActivo(0);
      } else {
        setActivo((i) => Math.min(i + 1, filtered.length - 1));
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      setActivo((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      if (!open) return;
      // Con una opción resaltada se elige esa; si solo queda una coincidencia, también.
      const elegido = filtered[activo] ?? (filtered.length === 1 ? filtered[0] : undefined);
      if (elegido) {
        e.preventDefault();
        handleSelect(elegido);
      }
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
        setActivo(-1);
      }
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  const handleClear = () => {
    setSelected(null);
    setQuery("");
    setOpen(true);
    inputRef.current?.focus();
  };

  // Cambiar viscosidad, existencia o marca invalida lo que depende de eso (marca y productos).
  const elegirViscosidad = (id: number) => {
    descartarPendiente();
    if (id === selectedViscosidad) return;
    setSelectedViscosidad(id);
    setSelectedMarca(null);
    setSelectedAceites([]);
    irAlPaso("paso-existencia");
  };

  const elegirExistencia = (valor: Existencia) => {
    descartarPendiente();
    if (valor === existencia) return;
    setExistencia(valor);
    setSelectedMarca(null);
    setSelectedAceites([]);
  };

  const elegirMarca = (id: number) => {
    descartarPendiente();
    if (id === selectedMarca) return;
    setSelectedMarca(id);
    setSelectedAceites([]);
    irAlPaso("paso-cantidad");
  };

  const handleNuevaCotizacion = () => {
    descartarPendiente();
    setSelected(null);
    setQuery("");
    setTipoServicio("motor");
    setSelectedViscosidad(null);
    setExistencia("stock");
    setSelectedMarca(null);
    setSelectedAceites([]);
    setSelectedFiltro(null);
    setSelectedFiltroAire(null);
    setSelectedFiltroCombustible(null);
    setSelectedFiltroCaja(null);
    setCantidadLitros("4");
    setCantidadGalones("1");
    setRawCotizacionItems([]);
    setCotizacionAPI(null);
    setQuotationDataForModal(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Progreso del wizard: un paso por sección de la página. El paso actual es el primero sin
  // completar; Tipo, Existencia, Cantidad y Filtros traen un valor por defecto, así que se
  // dan por hechos junto con el paso anterior.
  const pasos = [
    { label: "Modelo", done: !!selected },
    { label: "Tipo", done: !!selected },
    { label: "Viscosidad", done: !!selectedViscosidad },
    { label: "Existencia", done: !!selectedViscosidad },
    { label: "Marca", done: !!selectedMarca },
    { label: "Cantidad", done: !!selectedMarca },
    { label: "Productos", done: selectedAceites.length > 0 },
    { label: "Filtros", done: selectedAceites.length > 0 },
    { label: "Cotizar", done: false },
  ];
  const pasoActual = pasos.findIndex((p) => !p.done);

  return (
    <div className="min-h-screen">
      {/* Page header */}
      <div className="pt-24 pb-8 px-4 bg-gradient-to-b from-card/40 to-transparent border-b border-border">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
              <ClipboardList className="w-5 h-5 text-primary-text" />
            </div>
            <div>
              <p className="text-xs font-semibold text-primary-text uppercase tracking-widest">
                Herramienta interactiva
              </p>
              <h1
                className="text-3xl md:text-4xl font-bold text-foreground"
                style={{ fontFamily: "'Bebas Neue', sans-serif" }}
              >
                COTIZADOR
              </h1>
            </div>
          </div>
          <p className="text-muted-foreground text-sm ml-13">
            Seleccioná el modelo de tu vehículo para comenzar la cotización.
          </p>
        </div>
      </div>

      {/* Progreso */}
      <div className="sticky top-16 z-30 bg-background/95 backdrop-blur-md border-b border-border">
        <div className="max-w-3xl mx-auto px-4 py-3">
          <p className="text-xs font-semibold text-foreground mb-2">
            Paso {pasoActual + 1} de {pasos.length}
            <span className="text-muted-foreground font-normal"> · {pasos[pasoActual].label}</span>
          </p>
          <ol className="grid grid-cols-9 gap-1" aria-label="Progreso de la cotización">
            {pasos.map((paso, i) => (
              <li key={paso.label} aria-current={i === pasoActual ? "step" : undefined} className="min-w-0">
                <div
                  className={`h-1.5 rounded-full transition-colors duration-300 ${
                    i < pasoActual ? "bg-primary" : i === pasoActual ? "bg-primary/40" : "bg-secondary"
                  }`}
                />
                <span
                  className={`mt-1 hidden sm:block truncate text-xs ${
                    i <= pasoActual ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {paso.label}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <main className="max-w-3xl mx-auto px-4 py-10">
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <h2 className="text-xl font-bold text-foreground mb-2 flex items-center gap-2">
            <Car className="w-5 h-5 text-primary-text" /> Modelo del vehículo
          </h2>
          <p className="text-sm text-muted-foreground mb-6">
            Escribí para buscar y elegí tu modelo de la lista.
          </p>

          {/* Combobox (patrón ARIA: input role=combobox + listbox/option; el foco queda en el input) */}
          <label htmlFor="cotizador-modelo" className="mb-2 block text-sm font-semibold text-foreground">
            Buscá tu modelo
          </label>
          <div ref={wrapperRef} className="relative">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none z-10" />
              <input
                id="cotizador-modelo"
                ref={inputRef}
                type="text"
                role="combobox"
                aria-expanded={listaAbierta}
                aria-controls={listaAbierta && filtered.length > 0 ? "cotizador-modelos" : undefined}
                aria-autocomplete="list"
                aria-activedescendant={listaAbierta && activo >= 0 ? `cotizador-modelo-${activo}` : undefined}
                autoComplete="off"
                enterKeyHint="go"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOpen(true);
                  setActivo(-1);
                  if (selected && e.target.value !== selected) {
                    setSelected(null);
                  }
                }}
                onFocus={() => setOpen(true)}
                onKeyDown={handleKeyDownModelo}
                placeholder={
                  loading
                    ? "Cargando modelos…"
                    : "Buscar modelo (ej: Toyota Vitz, Kia Sportage…)"
                }
                disabled={loading || !!error}
                className="w-full min-h-11 bg-card border border-border rounded-xl py-3 pl-11 pr-24 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition disabled:opacity-50"
              />
              <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center">
                {query && !loading && !error && (
                  <button
                    type="button"
                    onClick={handleClear}
                    aria-label="Limpiar"
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                {loading ? (
                  <span className="flex h-11 w-11 items-center justify-center">
                    <Loader2 className="w-4 h-4 animate-spin text-primary-text" />
                  </span>
                ) : !error ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen((o) => !o);
                      inputRef.current?.focus();
                    }}
                    aria-label="Abrir lista"
                    aria-expanded={listaAbierta}
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`}
                    />
                  </button>
                ) : null}
              </div>
            </div>

            {/* Dropdown */}
            {listaAbierta && (
              <div className="absolute z-20 mt-2 w-full rounded-2xl border border-border bg-card shadow-lg overflow-hidden">
                <div role="status" className="px-4 py-2 text-xs text-muted-foreground border-b border-border bg-secondary/30">
                  {filtered.length}{" "}
                  {filtered.length === 1 ? "modelo" : "modelos"}
                  {query && filtered.length > 0 && ` · "${query}"`}
                </div>
                {filtered.length === 0 ? (
                  <div className="py-8 text-center text-sm text-muted-foreground">
                    Sin coincidencias para "{query}"
                  </div>
                ) : (
                  <ul
                    id="cotizador-modelos"
                    role="listbox"
                    aria-label="Modelos de vehículo"
                    className="max-h-72 overflow-y-auto divide-y divide-border"
                  >
                    {filtered.map((modelo, i) => {
                      const active = selected === modelo;
                      return (
                        <li
                          key={modelo}
                          id={`cotizador-modelo-${i}`}
                          role="option"
                          aria-selected={active}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleSelect(modelo)}
                          onMouseEnter={() => setActivo(i)}
                          className={`min-h-11 cursor-pointer px-4 py-3 flex items-center justify-between gap-3 text-sm transition-colors ${
                            active
                              ? "bg-primary/10 text-primary-text"
                              : i === activo
                                ? "bg-secondary text-foreground"
                                : "text-foreground hover:bg-secondary/40"
                          }`}
                        >
                          <span className="font-medium">{modelo}</span>
                          {active && (
                            <CheckCircle2 className="w-4 h-4 text-primary-text shrink-0" />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Error: se distingue de "sin resultados" */}
          {error && !loading && (
            <div className="mt-4">
              <ErrorCarga
                titulo="No se pudieron cargar los modelos"
                consulta="Hola, quería cotizar aceite pero no me cargó la lista de modelos."
                onRetry={fetchModelos}
                reintentando={modelosQ.isFetching}
              />
            </div>
          )}

          {/* Tipo de aceite (motor o caja) */}
          {selected && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              id="paso-tipo"
              className="mt-10 scroll-mt-36"
            >
              <h2 className="text-xl font-bold text-foreground mb-2 flex items-center gap-2">
                <ListChecks className="w-5 h-5 text-primary-text" /> Tipo de aceite
              </h2>
              <p className="text-sm text-muted-foreground mb-6">
                ¿Para qué sistema necesitás el aceite?
              </p>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    { value: "motor", label: "Motor", icon: Wrench },
                    { value: "caja", label: "Caja", icon: Cog },
                  ] as { value: TipoServicio; label: string; icon: LucideIcon }[]
                ).map(({ value, label, icon: Icon }) => {
                  const active = tipoServicio === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => { descartarPendiente(); setTipoServicio(value); }}
                      className={`relative flex flex-col items-center justify-center gap-2 rounded-2xl border-2 py-5 px-3 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                        active
                          ? "border-primary bg-primary/10 text-primary-text shadow-md scale-[1.03]"
                          : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-secondary/40 hover:text-foreground"
                      }`}
                    >
                      <Icon className="w-6 h-6" />
                      <span>{label}</span>
                      {active && (
                        <span className="absolute top-2 right-2">
                          <CheckCircle2 className="w-4 h-4 text-primary-text" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* Viscosidades */}
          {selected && (
            <motion.div
              id="paso-viscosidad"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="mt-10 scroll-mt-36"
            >
              <h2 className="text-xl font-bold text-foreground mb-2 flex items-center gap-2">
                <Droplets className="w-5 h-5 text-primary-text" /> Viscosidad
              </h2>
              <p className="text-sm text-muted-foreground mb-6">
                Seleccioná la viscosidad del aceite
              </p>
              {viscosidadesLoading ? (
                <div className="flex items-center justify-center py-8" role="status" aria-label="Cargando viscosidades">
                  <Loader2 className="w-5 h-5 animate-spin text-primary-text" />
                </div>
              ) : viscQ.isError ? (
                <ErrorCarga
                  titulo="No se pudieron cargar las viscosidades"
                  consulta={`Hola, quería cotizar aceite para ${selected} pero no me cargaron las viscosidades.`}
                  onRetry={() => viscQ.refetch()}
                  reintentando={viscQ.isFetching}
                />
              ) : filteredViscosidades.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  No hay viscosidades disponibles para este tipo de aceite
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {filteredViscosidades.map((visc) => {
                    const active = selectedViscosidad === visc.id_viscosidad;
                    return (
                      <button
                        key={visc.id_viscosidad}
                        type="button"
                        aria-pressed={active}
                        onClick={() => elegirViscosidad(visc.id_viscosidad)}
                        className={`relative min-h-11 rounded-xl border-2 py-3 px-3 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                          active
                            ? "border-primary bg-primary/10 text-primary-text shadow-md"
                            : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-secondary/40 hover:text-foreground"
                        }`}
                      >
                        {visc.descripcion}
                        {active && (
                          <span className="absolute top-1 right-1">
                            <CheckCircle2 className="w-4 h-4 text-primary-text" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* Existencia */}
          {selected && selectedViscosidad && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              id="paso-existencia"
              className="mt-10 scroll-mt-36"
            >
              <h2 className="text-xl font-bold text-foreground mb-2 flex items-center gap-2">
                <PackageCheck className="w-5 h-5 text-primary-text" /> Existencia
              </h2>
              <p className="text-sm text-muted-foreground mb-6">
                ¿Qué productos querés ver?
              </p>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    { value: "stock", label: "Con Stock", icon: PackageCheck },
                    { value: "todos", label: "Todos", icon: Package },
                  ] as { value: Existencia; label: string; icon: LucideIcon }[]
                ).map(({ value, label, icon: Icon }) => {
                  const active = existencia === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => elegirExistencia(value)}
                      className={`relative flex flex-col items-center justify-center gap-2 rounded-2xl border-2 py-5 px-3 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                        active
                          ? "border-primary bg-primary/10 text-primary-text shadow-md scale-[1.03]"
                          : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-secondary/40 hover:text-foreground"
                      }`}
                    >
                      <Icon className="w-6 h-6" />
                      <span>{label}</span>
                      {active && (
                        <span className="absolute top-2 right-2">
                          <CheckCircle2 className="w-4 h-4 text-primary-text" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* Marcas */}
          {selected && selectedViscosidad && (
            <motion.div
              id="paso-marca"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="mt-10 scroll-mt-36"
            >
              <h2 className="text-xl font-bold text-foreground mb-2 flex items-center gap-2">
                <Tag className="w-5 h-5 text-primary-text" /> Marca
              </h2>
              <p className="text-sm text-muted-foreground mb-6">
                Seleccioná la marca del aceite
              </p>
              {marcasLoading ? (
                <div className="flex items-center justify-center py-8" role="status" aria-label="Cargando marcas">
                  <Loader2 className="w-5 h-5 animate-spin text-primary-text" />
                </div>
              ) : marcasQ.isError ? (
                <ErrorCarga
                  titulo="No se pudieron cargar las marcas"
                  consulta={`Hola, quería cotizar aceite ${viscosidadDesc ?? ""} para ${selected} pero no me cargaron las marcas.`}
                  onRetry={() => marcasQ.refetch()}
                  reintentando={marcasQ.isFetching}
                />
              ) : marcas.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  No hay marcas disponibles para esta viscosidad
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {marcas.map((marca) => {
                    const active = selectedMarca === marca.id_marca;
                    return (
                      <button
                        key={marca.id_marca}
                        type="button"
                        aria-pressed={active}
                        onClick={() => elegirMarca(marca.id_marca)}
                        className={`relative min-h-11 rounded-xl border-2 py-3 px-3 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 flex flex-col items-center gap-1 ${
                          active
                            ? "border-primary bg-primary/10 text-primary-text shadow-md"
                            : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-secondary/40 hover:text-foreground"
                        }`}
                      >
                        <span>{marca.aceite}</span>
                        {(() => {
                          const val = marca.valoracion ?? valoracionPorMarca.get(marca.id_marca) ?? null;
                          return val != null ? (
                            <span className="inline-flex gap-px leading-none" aria-label={`${val} de 5 estrellas`}>
                              {Array.from({ length: 5 }, (_, i) => (
                                <span key={i} style={{ fontSize: "11px" }} className={i < val ? "text-warning" : "text-muted-foreground/40"}>★</span>
                              ))}
                            </span>
                          ) : null;
                        })()}
                        {active && (
                          <span className="absolute top-1 right-1">
                            <CheckCircle2 className="w-4 h-4 text-primary-text" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* Cantidad de aceite */}
          {selected && selectedViscosidad && selectedMarca && (() => {
            // Unidad en que se vende cada aceite de esta marca (LT o GAL, del catálogo): si todos
            // comparten unidad se pide solo esa; si no (o falta el dato), se piden las dos como antes.
            // El cálculo del total no cambia: se siguen mandando litros y galones.
            const unidades = aceites.map((a) => stockPorId.get(a.id_articulo)?.unidad);
            const conocidas = aceites.length > 0 && unidades.every((u) => !!u);
            const soloGalones = conocidas && unidades.every((u) => u === "GAL");
            const soloLitros = conocidas && unidades.every((u) => u !== "GAL");
            const litros = parseFloat(cantidadLitros || "0") || 0;
            const galones = parseFloat(cantidadGalones || "0") || 0;
            return (
              <motion.div
                id="paso-cantidad"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="mt-10 scroll-mt-36"
              >
                <h2 className="text-xl font-bold text-foreground mb-2 flex items-center gap-2">
                  <Beaker className="w-5 h-5 text-primary-text" /> Cantidad de aceite
                </h2>
                <p className="text-sm text-muted-foreground mb-6">
                  ¿Cuánto aceite lleva tu vehículo? Revisá el manual; si no estás seguro, dejá el valor sugerido y lo confirmamos por WhatsApp.
                </p>
                <div className={soloLitros || soloGalones ? "grid grid-cols-1 gap-4 sm:max-w-xs" : "grid grid-cols-2 gap-4"}>
                  {!soloGalones && (
                    <CampoCantidad
                      id="cotizador-litros"
                      label="Litros"
                      value={cantidadLitros}
                      onChange={setCantidadLitros}
                      ayuda={soloLitros ? "Estos aceites se venden por litro" : "Para aceites que se venden por litro"}
                      equivalencia={litros > 0 ? `≈ ${fmtEquiv(litros / LITROS_POR_GALON)} gal` : undefined}
                    />
                  )}
                  {!soloLitros && (
                    <CampoCantidad
                      id="cotizador-galones"
                      label="Galones"
                      value={cantidadGalones}
                      onChange={setCantidadGalones}
                      ayuda={soloGalones ? "Estos aceites se venden por galón" : "Para aceites que se venden por galón"}
                      equivalencia={galones > 0 ? `≈ ${fmtEquiv(galones * LITROS_POR_GALON)} L` : undefined}
                    />
                  )}
                </div>
                {/* Descuento fijo: informativo, no editable */}
                <div className="mt-4 flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
                  <Percent className="w-5 h-5 text-primary-text shrink-0" />
                  <p className="text-sm text-foreground">
                    <span className="font-bold text-primary-text">{DESCUENTO_PORCENTAJE}% de descuento</span>{" "}
                    aplicado automáticamente sobre el precio de lista.
                  </p>
                </div>
              </motion.div>
            );
          })()}

          {/* Aceites */}
          {selected && selectedViscosidad && selectedMarca && (
            <motion.div
              id="paso-productos"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="mt-10 scroll-mt-36"
            >
              <h2 className="text-xl font-bold text-foreground mb-2 flex items-center gap-2">
                <Package className="w-5 h-5 text-primary-text" /> Productos
              </h2>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
                <p className="text-sm text-muted-foreground">
                  Cada opción es un aceite diferente — elegí el que preferís cotizar.
                </p>
                {!aceitesLoading &&
                  aceites.filter((a) => filtrarPorStock(a.id_articulo)).length > 0 && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedAceites(
                            aceites
                              .filter((a) => filtrarPorStock(a.id_articulo))
                              .map((a) => a.id_articulo)
                          )
                        }
                        className="inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-semibold text-primary-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Marcar todos
                      </button>
                      <span className="text-xs text-muted-foreground" aria-hidden="true">|</span>
                      <button
                        type="button"
                        onClick={() => setSelectedAceites([])}
                        className="inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-semibold text-muted-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Desmarcar todos
                      </button>
                    </div>
                  )}
              </div>
              {aceitesLoading ? (
                <div className="flex items-center justify-center py-8" role="status" aria-label="Cargando productos">
                  <Loader2 className="w-5 h-5 animate-spin text-primary-text" />
                </div>
              ) : aceitesQ.isError ? (
                <ErrorCarga
                  titulo="No se pudieron cargar los productos"
                  consulta={`Hola, quería cotizar aceite ${viscosidadDesc ?? ""} para ${selected} pero no me cargaron los productos.`}
                  onRetry={() => aceitesQ.refetch()}
                  reintentando={aceitesQ.isFetching}
                />
              ) : aceites.filter((a) => filtrarPorStock(a.id_articulo)).length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  No hay productos disponibles
                </div>
              ) : (() => {
                const aceitesVisible = aceites.filter((a) => filtrarPorStock(a.id_articulo));
                const rankMap = computeRankBadges(aceitesVisible);
                return (
                  <div className="space-y-2">
                    {aceitesVisible.map((aceite) => {
                      const badge = rankMap.get(aceite.id_articulo);
                      // Precio de lista y precio web (con el descuento fijo) y stock, si el catálogo ya cargó.
                      const bruto = precioBrutoPorId.get(aceite.id_articulo);
                      const info = stockPorId.get(aceite.id_articulo);
                      const unidadStock = info?.unidad === "GAL" ? " gal" : info?.unidad ? " L" : "";
                      return (
                        <label
                          key={aceite.id_articulo}
                          className="flex min-h-11 items-center gap-3 p-3 rounded-xl border-2 border-border bg-card hover:bg-secondary/40 cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2"
                        >
                          <input
                            type="checkbox"
                            checked={selectedAceites.includes(aceite.id_articulo)}
                            onChange={() => toggleAceite(aceite.id_articulo)}
                            className="w-5 h-5 shrink-0 rounded accent-primary cursor-pointer"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-foreground">
                              {aceite.articulo}
                            </p>
                            {(() => {
                              const val = aceite.valoracion ?? valoracionMarcaSel;
                              return val != null ? (
                                <span className="inline-flex gap-px leading-none mt-0.5" aria-label={`${val} de 5 estrellas`}>
                                  {Array.from({ length: 5 }, (_, i) => (
                                    <span key={i} style={{ fontSize: "11px" }} className={i < val ? "text-warning" : "text-muted-foreground/40"}>★</span>
                                  ))}
                                </span>
                              ) : null;
                            })()}
                            {(bruto != null && bruto > 0) || info ? (
                              <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-xs">
                                {bruto != null && bruto > 0 && (
                                  <span>
                                    {DESCUENTO_PORCENTAJE > 0 && (
                                      <span className="mr-1.5 text-muted-foreground line-through">{fmtGs(bruto)}</span>
                                    )}
                                    <span className="font-bold text-primary-text">
                                      {fmtGs(bruto * (1 - DESCUENTO_PORCENTAJE / 100))}
                                    </span>
                                  </span>
                                )}
                                {info &&
                                  (info.stock > 0 ? (
                                    <span className="text-muted-foreground">Stock: {info.stock}{unidadStock}</span>
                                  ) : (
                                    <span className="font-semibold text-warning">Sin stock</span>
                                  ))}
                              </p>
                            ) : null}
                          </div>
                          {badge && (
                            <span className={`shrink-0 text-xs font-semibold px-2 py-0.5 rounded-full ${badge.className}`}>
                              {badge.emoji} {badge.label}
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                );
              })()}
            </motion.div>
          )}

          {/* Marca de los filtros */}
          {selected &&
            selectedAceites.length > 0 &&
            ((tipoServicio === "motor" &&
              (filtrosLoading ||
                filtrosAireLoading ||
                filtrosCombustibleLoading ||
                filtrosAceite.length > 0 ||
                filtrosAire.length > 0 ||
                filtrosCombustible.length > 0 ||
                filtrosAceiteQ.isError ||
                filtrosAireQ.isError ||
                filtrosCombustibleQ.isError)) ||
              (tipoServicio === "caja" &&
                (filtrosCajaLoading || filtrosCaja.length > 0 || filtrosCajaQ.isError))) && (
            <motion.div
              id="paso-filtros"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="mt-10 scroll-mt-36"
            >
              <h2 className="text-xl font-bold text-foreground mb-2 flex items-center gap-2">
                <Filter className="w-5 h-5 text-primary-text" /> Marca de los filtros
              </h2>
              <p className="text-sm text-muted-foreground mb-6">
                Elegí una marca por filtro. Tocá la elegida otra vez para sacarla, o marcá "No lo necesito".
              </p>

              {(() => {
                const grupos =
                  tipoServicio === "motor"
                    ? [
                        {
                          key: "aceite",
                          label: "Filtro de aceite",
                          icon: Droplets,
                          loading: filtrosLoading,
                          error: filtrosAceiteQ.isError,
                          reintentar: () => filtrosAceiteQ.refetch(),
                          reintentando: filtrosAceiteQ.isFetching,
                          items: filtrosAceite,
                          selected: selectedFiltro,
                          onSelect: setSelectedFiltro,
                        },
                        {
                          key: "aire",
                          label: "Filtro de aire",
                          icon: Wind,
                          loading: filtrosAireLoading,
                          error: filtrosAireQ.isError,
                          reintentar: () => filtrosAireQ.refetch(),
                          reintentando: filtrosAireQ.isFetching,
                          items: filtrosAire,
                          selected: selectedFiltroAire,
                          onSelect: setSelectedFiltroAire,
                        },
                        {
                          key: "combustible",
                          label: "Filtro de combustible",
                          icon: Fuel,
                          loading: filtrosCombustibleLoading,
                          error: filtrosCombustibleQ.isError,
                          reintentar: () => filtrosCombustibleQ.refetch(),
                          reintentando: filtrosCombustibleQ.isFetching,
                          items: filtrosCombustible,
                          selected: selectedFiltroCombustible,
                          onSelect: setSelectedFiltroCombustible,
                        },
                      ]
                    : [
                        {
                          key: "caja",
                          label: "Filtro de caja",
                          icon: Cog,
                          loading: filtrosCajaLoading,
                          error: filtrosCajaQ.isError,
                          reintentar: () => filtrosCajaQ.refetch(),
                          reintentando: filtrosCajaQ.isFetching,
                          items: filtrosCaja,
                          selected: selectedFiltroCaja,
                          onSelect: setSelectedFiltroCaja,
                        },
                      ];

                const visibles = grupos.filter(
                  (g) => g.loading || g.error || g.items.length > 0
                );
                if (visibles.length === 0) return null;

                const colsClass =
                  visibles.length === 1
                    ? "grid-cols-1"
                    : visibles.length === 2
                      ? "grid-cols-1 sm:grid-cols-2"
                      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";

                return (
                  <div className={`grid ${colsClass} gap-4`}>
                    {visibles.map((g) => (
                      <div
                        key={g.key}
                        className="rounded-2xl border border-border bg-card/40 p-4"
                      >
                        <div className="flex items-center gap-2 mb-3">
                          <g.icon className="w-4 h-4 text-primary-text" />
                          <p className="text-sm font-semibold text-foreground/90">
                            {g.label}
                          </p>
                        </div>
                        {g.loading ? (
                          <div className="flex items-center justify-center py-6" role="status" aria-label={`Cargando ${g.label.toLowerCase()}`}>
                            <Loader2 className="w-5 h-5 animate-spin text-primary-text" />
                          </div>
                        ) : g.error ? (
                          <ErrorCarga
                            titulo={`No se pudo cargar el ${g.label.toLowerCase()}`}
                            consulta={`Hola, quería cotizar para ${selected} y no me cargó el ${g.label.toLowerCase()}.`}
                            onRetry={g.reintentar}
                            reintentando={g.reintentando}
                          />
                        ) : (() => {
                          const rankMap = computeRankBadges(g.items.map(f => ({ id_articulo: f.id_marca, cantidad_vendida: f.cantidad_vendida })));
                          return (
                            <div className="flex flex-col gap-2">
                              {g.items.map((filtro) => {
                                const active = g.selected === filtro.id_marca;
                                const badge = rankMap.get(filtro.id_marca);
                                return (
                                  <button
                                    key={filtro.id_marca}
                                    type="button"
                                    aria-pressed={active}
                                    // Tocar la marca elegida la saca (queda sin filtro de ese tipo)
                                    onClick={() => g.onSelect(active ? null : filtro.id_marca)}
                                    className={`relative min-h-11 w-full rounded-xl border-2 py-3 px-3 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                                      active
                                        ? "border-primary bg-primary/10 text-primary-text shadow-md"
                                        : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-secondary/40 hover:text-foreground"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex flex-col items-start gap-0.5 min-w-0">
                                        <span>{filtro.descripcion}</span>
                                        {(() => {
                                          const val = filtro.valoracion ?? valoracionPorMarca.get(filtro.id_marca) ?? null;
                                          return val != null ? (
                                            <span className="inline-flex gap-px leading-none" aria-label={`${val} de 5 estrellas`}>
                                              {Array.from({ length: 5 }, (_, i) => (
                                                <span key={i} style={{ fontSize: "11px" }} className={i < val ? "text-warning" : "text-muted-foreground/40"}>★</span>
                                              ))}
                                            </span>
                                          ) : null;
                                        })()}
                                      </div>
                                      {badge && (
                                        <span className={`shrink-0 text-xs font-semibold px-2 py-0.5 rounded-full ${badge.className}`}>
                                          {badge.emoji} {badge.label}
                                        </span>
                                      )}
                                    </div>
                                    {active && (
                                      <span className="absolute top-1 right-1">
                                        <CheckCircle2 className="w-4 h-4 text-primary-text" />
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                              <button
                                type="button"
                                aria-pressed={g.selected === null}
                                onClick={() => g.onSelect(null)}
                                className={`relative min-h-11 w-full rounded-xl border-2 border-dashed py-3 px-3 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                                  g.selected === null
                                    ? "border-primary bg-primary/10 text-primary-text"
                                    : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-secondary/40 hover:text-foreground"
                                }`}
                              >
                                No lo necesito
                                {g.selected === null && (
                                  <span className="absolute top-1 right-1">
                                    <CheckCircle2 className="w-4 h-4 text-primary-text" />
                                  </span>
                                )}
                              </button>
                            </div>
                          );
                        })()}
                      </div>
                    ))}
                  </div>
                );
              })()}
            </motion.div>
          )}

          {/* Selected summary */}
          <AnimatePresence>
            {selected && (
              <motion.div
                key={selected}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3 }}
                className="mt-6 p-4 rounded-2xl border border-primary/30 bg-primary/5 flex items-start gap-3"
              >
                <CheckCircle2 className="w-5 h-5 text-primary-text shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground uppercase tracking-widest font-semibold mb-1">
                    Modelo seleccionado
                  </p>
                  <p className="text-sm font-bold text-foreground">{selected}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Aceite para:{" "}
                    <span className="text-primary-text font-semibold capitalize">
                      {tipoServicio}
                    </span>
                  </p>
                  {selectedViscosidad && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Viscosidad:{" "}
                      <span className="text-primary-text font-semibold">
                        {filteredViscosidades.find(
                          (v) => v.id_viscosidad === selectedViscosidad
                        )?.descripcion}
                      </span>
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    Existencia:{" "}
                    <span className="text-primary-text font-semibold capitalize">
                      {existencia === "stock" ? "Con Stock" : "Todos"}
                    </span>
                  </p>
                  {selectedMarca && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Marca:{" "}
                      <span className="text-primary-text font-semibold">
                        {marcas.find((m) => m.id_marca === selectedMarca)?.aceite}
                      </span>
                    </p>
                  )}
                  {selectedAceites.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Productos:{" "}
                      <span className="text-primary-text font-semibold">
                        {selectedAceites.length} seleccionado
                        {selectedAceites.length !== 1 ? "s" : ""}
                      </span>
                    </p>
                  )}
                  {selectedAceites.length > 0 &&
                    tipoServicio === "motor" &&
                    selectedFiltro && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Marca del filtro de aceite:{" "}
                        <span className="text-primary-text font-semibold">
                          {filtrosAceite.find(
                            (f) => f.id_marca === selectedFiltro
                          )?.descripcion}
                        </span>
                      </p>
                    )}
                  {selectedAceites.length > 0 &&
                    tipoServicio === "motor" &&
                    selectedFiltroAire && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Marca del filtro de aire:{" "}
                        <span className="text-primary-text font-semibold">
                          {filtrosAire.find(
                            (f) => f.id_marca === selectedFiltroAire
                          )?.descripcion}
                        </span>
                      </p>
                    )}
                  {selectedAceites.length > 0 &&
                    tipoServicio === "motor" &&
                    selectedFiltroCombustible && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Marca del filtro de combustible:{" "}
                        <span className="text-primary-text font-semibold">
                          {filtrosCombustible.find(
                            (f) => f.id_marca === selectedFiltroCombustible
                          )?.descripcion}
                        </span>
                      </p>
                    )}
                  {selectedAceites.length > 0 &&
                    tipoServicio === "caja" &&
                    selectedFiltroCaja && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Marca del filtro de caja:{" "}
                        <span className="text-primary-text font-semibold">
                          {filtrosCaja.find(
                            (f) => f.id_marca === selectedFiltroCaja
                          )?.descripcion}
                        </span>
                      </p>
                    )}
                  {selectedAceites.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Descuento:{" "}
                      <span className="text-primary-text font-semibold">
                        {DESCUENTO_PORCENTAJE}%
                      </span>
                    </p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Botón Generar Cotización: después del resumen, para revisar antes de cotizar */}
          {selected && selectedAceites.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="mt-6"
            >
              <button
                onClick={fetchCotizacionAPI}
                disabled={loadingCotizacion}
                className="w-full flex items-center justify-center gap-3 px-6 py-4 rounded-2xl bg-gradient-to-r from-primary to-primary/80 text-primary-foreground font-bold text-lg hover:shadow-lg hover:from-primary/90 transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {loadingCotizacion ? (
                  <>
                    <Loader2 className="w-6 h-6 animate-spin" />
                    Generando...
                  </>
                ) : (
                  <>
                    <Calculator className="w-6 h-6" />
                    Generar Cotización
                  </>
                )}
              </button>
            </motion.div>
          )}

          {selected && (
            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleNuevaCotizacion}
                className="inline-flex min-h-11 items-center gap-2 px-5 py-3 rounded-xl border border-border bg-card text-sm font-semibold text-muted-foreground hover:text-foreground hover:border-primary/40 hover:bg-secondary/40 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <RotateCcw className="w-4 h-4" />
                Nueva cotización
              </button>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                className="inline-flex min-h-11 items-center gap-2 px-5 py-3 rounded-xl border border-border bg-card text-sm font-semibold text-muted-foreground hover:text-foreground hover:border-primary/40 hover:bg-secondary/40 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <ChevronDown className="w-4 h-4 rotate-180" />
                Volver arriba
              </button>
            </div>
          )}
        </motion.section>
      </main>

      {/* Modal de Cotización */}
      {(quotationDataForModal || quotationData) && (
        <QuotationModal
          isOpen={showQuotationModal}
          onClose={() => setShowQuotationModal(false)}
          data={quotationDataForModal || quotationData!}
          cantidadLitros={cantidadLitros || "4"}
          cantidadGalones={cantidadGalones || "1"}
          aceitesSeleccionados={aceites
            .filter((a) => selectedAceites.includes(a.id_articulo))
            .map((a) => ({
              id: a.id_articulo,
              nombre: a.articulo.replace(/-\d+$/, "").trim(),
              precioBruto: precioBrutoPorId.get(a.id_articulo) ?? null,
              valoracion: a.valoracion ?? valoracionMarcaSel,
            }))}
          apiData={cotizacionAPI?.resultado ? { resultado: cotizacionAPI.resultado } : undefined}
        />
      )}
    </div>
  );
}
