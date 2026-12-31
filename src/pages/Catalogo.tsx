import { useEffect, useState, useMemo, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUp, Search, PackageSearch, X, SlidersHorizontal, Percent, ClipboardList, CloudOff, RefreshCw, MessageCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useArticulos, conPrecioWeb, normalizarViscosidad } from "@/hooks/useArticulos";
import { useViscosidades } from "@/hooks/useViscosidades";
import ArticleCard from "@/components/ArticleCard";
import ProductModal from "@/components/ProductModal";
import { useRubros } from "@/hooks/useRubros";
import { useMarcas } from "@/hooks/useMarcas";
import FilterSidebar from "@/components/FilterSidebar";
import type { Articulo } from "@/hooks/useArticulos";
import { computeRankBadges } from "@/lib/salesRanking";
import type { RankBadge } from "@/lib/salesRanking";
import { ASISTENTE_HABILITADO, DESCUENTO_PORCENTAJE, WHATSAPP_NUMBER } from "@/lib/config";

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const Catalogo = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [page, setPage] = useState(1);
  const pageSize = 16;

  const parseIds = (key: string): number[] =>
    (searchParams.get(key) || "")
      .split(",")
      .map((s) => Number(s))
      .filter((n) => Number.isFinite(n) && n > 0);

  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get("q") || "");
  const [activeRubroIds, setActiveRubroIds] = useState<number[]>(() => parseIds("rubro"));
  const [activeViscosidadIds, setActiveViscosidadIds] = useState<number[]>(() => parseIds("viscosidad"));
  // `?viscosidad=20W50` (texto, normalizado) se resuelve a ids cuando cargan las viscosidades
  const viscosidadTextoPendiente = useRef<string[]>(
    (searchParams.get("viscosidad") || "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s !== "" && !Number.isFinite(Number(s)))
      .map(normalizarViscosidad)
  );
  const [activeMarcaIds, setActiveMarcaIds] = useState<number[]>(() => parseIds("marca"));
  const [stockFilter, setStockFilter] = useState<"todos" | "stock" | "sin">(
    (searchParams.get("stock") as "todos" | "stock" | "sin") || "stock"
  );
  const [selectedArticulo, setSelectedArticulo] = useState<Articulo | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const loadMoreButtonRef = useRef<HTMLButtonElement>(null);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("q", debouncedSearch);
    if (activeRubroIds.length) params.set("rubro", activeRubroIds.join(","));
    if (activeViscosidadIds.length) params.set("viscosidad", activeViscosidadIds.join(","));
    if (activeMarcaIds.length) params.set("marca", activeMarcaIds.join(","));
    if (stockFilter !== "stock") params.set("stock", stockFilter);
    setSearchParams(params, { replace: true });
  }, [debouncedSearch, activeRubroIds, activeViscosidadIds, activeMarcaIds, stockFilter, setSearchParams]);

  const toggleId = (setter: React.Dispatch<React.SetStateAction<number[]>>) => (id: number) => {
    setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    setPage(1);
  };
  const handleToggleRubro = toggleId(setActiveRubroIds);
  const handleToggleViscosidad = toggleId(setActiveViscosidadIds);
  const handleToggleMarca = toggleId(setActiveMarcaIds);
  const handleClearRubros = () => { setActiveRubroIds([]); setPage(1); };
  const handleClearViscosidades = () => { setActiveViscosidadIds([]); setPage(1); };
  const handleClearMarcas = () => { setActiveMarcaIds([]); setPage(1); };
  const handleStockChange = (val: "todos" | "stock" | "sin") => { setStockFilter(val); setPage(1); };
  const handleClearAll = () => {
    setActiveRubroIds([]);
    setActiveViscosidadIds([]);
    setActiveMarcaIds([]);
    setStockFilter("stock");
    setPage(1);
  };

  const { rubros, loading: rubrosLoading, error: rubrosError } = useRubros();

  const { articulos, loading: articulosLoading, error: articulosError, refetch: refetchArticulos, fetching: articulosFetching } = useArticulos();
  const { viscosidades, loading: viscosidadesLoading, error: viscosidadesError } = useViscosidades();
  const { marcas, loading: marcasLoading, error: marcasError } = useMarcas();

  useEffect(() => {
    if (viscosidadesLoading || viscosidadTextoPendiente.current.length === 0) return;
    const buscados = viscosidadTextoPendiente.current;
    viscosidadTextoPendiente.current = [];
    const ids = viscosidades
      .filter((v) => buscados.includes(normalizarViscosidad(v.descripcion)))
      .map((v) => v.id_viscosidad);
    if (ids.length) setActiveViscosidadIds((prev) => Array.from(new Set([...prev, ...ids])));
  }, [viscosidadesLoading, viscosidades]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY || window.pageYOffset;
      setShowScrollTop(scrollY > 360);
      setIsScrolled(scrollY > 80);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Prefiltro de stock: base sobre la que se calculan filtros cruzados y resultados
  const matchesStockFilter = (a: Articulo) => {
    if (stockFilter === "todos") return true;
    const tiene = (a.stock ?? 0) > 0;
    return stockFilter === "stock" ? tiene : !tiene;
  };
  const articulosBase = useMemo(
    () => articulos.filter(matchesStockFilter),
    [articulos, stockFilter]
  );

  const rubrosDisponibles = useMemo(() => {
    let subset = articulosBase;
    if (activeViscosidadIds.length) subset = subset.filter(a => a.id_viscosidad != null && activeViscosidadIds.includes(a.id_viscosidad));
    if (activeMarcaIds.length) subset = subset.filter(a => a.id_marca != null && activeMarcaIds.includes(a.id_marca));
    const ids = new Set(subset.map(a => a.id_rubro).filter(Boolean) as number[]);
    return rubros.filter(r => ids.has(r.id_rubro));
  }, [articulosBase, activeViscosidadIds, activeMarcaIds, rubros]);

  const viscosidadesDisponibles = useMemo(() => {
    let subset = activeRubroIds.length
      ? articulosBase.filter(a => a.id_rubro != null && activeRubroIds.includes(a.id_rubro) && a.id_viscosidad != null)
      : articulosBase.filter(a => a.id_viscosidad != null);
    if (activeMarcaIds.length) subset = subset.filter(a => a.id_marca != null && activeMarcaIds.includes(a.id_marca));
    const ids = new Set(subset.map(a => a.id_viscosidad!));
    return viscosidades.filter(v => ids.has(v.id_viscosidad));
  }, [articulosBase, activeRubroIds, activeMarcaIds, viscosidades]);

  const q = debouncedSearch.toLowerCase().trim();

  const availableMarcas = useMemo(() => {
    let subset = activeRubroIds.length
      ? articulosBase.filter(a => a.id_rubro != null && activeRubroIds.includes(a.id_rubro))
      : articulosBase;
    if (activeViscosidadIds.length) subset = subset.filter(a => a.id_viscosidad != null && activeViscosidadIds.includes(a.id_viscosidad));
    // Derivar marcas de los propios artículos (id_marca + descripción reales).
    // El nombre se toma de `marcas` (endpoint) si existe; si no, del artículo.
    const nombrePorId = new Map(marcas.map(m => [m.id_marca, m.descripcion_marca]));
    const vistos = new Map<number, string>();
    for (const a of subset) {
      if (a.id_marca == null) continue;
      if (!vistos.has(a.id_marca)) {
        vistos.set(a.id_marca, nombrePorId.get(a.id_marca) ?? a.descripcion_marca ?? `Marca ${a.id_marca}`);
      }
    }
    return Array.from(vistos.entries())
      .map(([id_marca, descripcion_marca]) => ({ id_marca, descripcion_marca }))
      .sort((a, b) => a.descripcion_marca.localeCompare(b.descripcion_marca));
  }, [articulosBase, activeRubroIds, activeViscosidadIds, marcas]);


  useEffect(() => {
    if (activeMarcaIds.length && availableMarcas.length > 0) {
      const valid = availableMarcas.map(m => m.id_marca);
      const filtered = activeMarcaIds.filter(id => valid.includes(id));
      if (filtered.length !== activeMarcaIds.length) setActiveMarcaIds(filtered);
    }
  }, [activeMarcaIds, availableMarcas]);

  useEffect(() => {
    if (activeViscosidadIds.length && viscosidadesDisponibles.length > 0) {
      const valid = viscosidadesDisponibles.map(v => v.id_viscosidad);
      const filtered = activeViscosidadIds.filter(id => valid.includes(id));
      if (filtered.length !== activeViscosidadIds.length) setActiveViscosidadIds(filtered);
    }
  }, [activeViscosidadIds, viscosidadesDisponibles]);

  // En catálogo: precio de lista (API) con el descuento fijo aplicado
  const articulosConPrecio = articulos.map(conPrecioWeb);

  // "20 w 50" y "20W-50" buscan lo mismo; solo se aplica si la consulta trae un número
  const qViscosidad = /\d/.test(q) ? normalizarViscosidad(q) : "";

  const displayedArticulos = articulosConPrecio.filter((a) => {
    const descripcion = (a.descripcion_articulo || "").toLowerCase();
    const marca = (a.descripcion_marca || "").toLowerCase();
    const rubro = (a.descripcion_rubro || "").toLowerCase();
    const matchesSearch = q === "" ? true
      : descripcion.includes(q) || marca.includes(q) || rubro.includes(q)
        || (qViscosidad !== "" && (
          normalizarViscosidad(a.descripcion_viscosidad) === qViscosidad
          || normalizarViscosidad(a.descripcion_articulo).includes(qViscosidad)
        ));
    const matchesRubro = activeRubroIds.length ? (a.id_rubro != null && activeRubroIds.includes(a.id_rubro)) : true;
    const matchesViscosidad = activeViscosidadIds.length ? (a.id_viscosidad != null && activeViscosidadIds.includes(a.id_viscosidad)) : true;
    const matchesMarca = activeMarcaIds.length ? (a.id_marca != null && activeMarcaIds.includes(a.id_marca)) : true;
    const tieneStock = (a.stock ?? 0) > 0;
    const matchesStock = stockFilter === "todos" ? true : stockFilter === "stock" ? tieneStock : !tieneStock;
    return matchesSearch && matchesRubro && matchesViscosidad && matchesMarca && matchesStock;
  });

  const paginatedArticulos = displayedArticulos.slice(0, page * pageSize);
  const hasMore = paginatedArticulos.length < displayedArticulos.length;

  // Ranking por rubro: compara artículos del mismo rubro entre sí
  const rankBadgeMap = useMemo(() => {
    const combined = new Map<number, RankBadge>();
    const byRubro = new Map<number | null | undefined, typeof articulos>();
    for (const a of articulos) {
      const key = a.id_rubro ?? null;
      if (!byRubro.has(key)) byRubro.set(key, []);
      byRubro.get(key)!.push(a);
    }
    for (const grupo of byRubro.values()) {
      const badges = computeRankBadges(grupo);
      for (const [id, badge] of badges) combined.set(id, badge);
    }
    return combined;
  }, [articulos]);

  const selectedIndex = selectedArticulo
    ? displayedArticulos.findIndex(a => a.id_articulo === selectedArticulo.id_articulo)
    : -1;
  const handlePrevArticulo = () => {
    if (selectedIndex > 0) setSelectedArticulo(displayedArticulos[selectedIndex - 1]);
  };
  const handleNextArticulo = () => {
    if (selectedIndex < displayedArticulos.length - 1) setSelectedArticulo(displayedArticulos[selectedIndex + 1]);
  };

  const activeRubroChips = useMemo(
    () => activeRubroIds.map(id => ({ id, name: rubros.find(r => r.id_rubro === id)?.descripcion_rubro ?? `#${id}` })),
    [activeRubroIds, rubros]
  );
  const activeViscosidadChips = useMemo(
    () => activeViscosidadIds.map(id => ({ id, name: viscosidades.find(v => v.id_viscosidad === id)?.descripcion ?? `#${id}` })),
    [activeViscosidadIds, viscosidades]
  );
  const activeMarcaChips = useMemo(
    () => activeMarcaIds.map(id => ({
      id,
      name: marcas.find(m => m.id_marca === id)?.descripcion_marca
        ?? articulos.find(a => a.id_marca === id)?.descripcion_marca
        ?? `#${id}`,
    })),
    [activeMarcaIds, marcas, articulos]
  );

  const filtrosActivosCount = activeRubroIds.length + activeViscosidadIds.length + activeMarcaIds.length + (stockFilter !== "stock" ? 1 : 0);
  // Error real: sin ningún dato para mostrar. No se confunde con "sin resultados".
  const sinDatosPorError = !!articulosError && !articulosLoading && articulos.length === 0;
  const whatsappConsultaUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hola, quiero consultar por productos de Lubrimec.")}`;

  const hasActiveFilters = activeRubroIds.length > 0 || activeViscosidadIds.length > 0 || activeMarcaIds.length > 0 || stockFilter !== "stock" || debouncedSearch !== "";

  return (
    <div className="min-h-screen">
      <a
        href="#product-grid"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-primary focus:text-primary-foreground focus:px-4 focus:py-2 focus:rounded-lg focus:text-sm"
      >
        Saltar al contenido
      </a>

      {/* Page header */}
      <div className="pt-24 pb-8 px-4 bg-gradient-to-b from-card/40 to-transparent border-b border-border">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-2" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
            CATÁLOGO DE PRODUCTOS
          </h1>
          <p className="text-muted-foreground text-sm">
            Lubricantes, aceites, filtros y más — filtrá por categoría, marca y viscosidad.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-base sm:text-lg font-extrabold bg-promo text-promo-foreground">
              <Percent className="w-5 h-5 shrink-0" />
              {DESCUENTO_PORCENTAJE}% de descuento en todos los productos
            </p>
            {/* El que compra por volumen quiere el armador de pedidos, no el
                catálogo de a un producto: el acceso va justo donde mira el precio. */}
            <Link
              to="/mayorista"
              className={`inline-flex items-center gap-1.5 px-3 py-1 min-h-11 rounded-full text-sm font-medium text-muted-foreground border border-border hover:text-foreground hover:bg-secondary/50 transition ${focusRing}`}
            >
              <ClipboardList className="w-4 h-4" />
              ¿Comprás por volumen? Armá tu pedido mayorista
            </Link>
          </div>
        </div>
      </div>

      <div className="flex max-w-7xl mx-auto">
        {/* Sidebar */}
        <FilterSidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          collapsed={sidebarCollapsed}
          rubros={rubrosDisponibles}
          viscosidades={viscosidadesDisponibles}
          marcas={availableMarcas}
          activeRubroIds={activeRubroIds}
          activeViscosidadIds={activeViscosidadIds}
          activeMarcaIds={activeMarcaIds}
          onToggleRubro={handleToggleRubro}
          onToggleViscosidad={handleToggleViscosidad}
          onToggleMarca={handleToggleMarca}
          onClearRubros={handleClearRubros}
          onClearViscosidades={handleClearViscosidades}
          onClearMarcas={handleClearMarcas}
          stockFilter={stockFilter}
          onStockChange={handleStockChange}
          onClearAll={handleClearAll}
          resultCount={displayedArticulos.length}
          loading={articulosLoading}
        />

        {/* Main content */}
        <main className="flex-1 min-w-0">
        {/* Sticky search bar */}
        <div className={`sticky top-16 z-40 pb-4 pt-3 px-4 bg-background/95 md:backdrop-blur-md transition-shadow ${isScrolled ? "border-b border-border shadow-sm" : ""}`}>
          <div className="flex items-center gap-3 mb-4">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className={`lg:hidden shrink-0 flex items-center justify-center gap-2 px-3 min-h-11 rounded-lg border border-border text-sm font-medium text-foreground hover:bg-secondary/50 transition-colors ${focusRing}`}
              aria-label={filtrosActivosCount > 0 ? `Abrir filtros, ${filtrosActivosCount} activos` : "Abrir filtros"}
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              Filtros{filtrosActivosCount > 0 ? ` (${filtrosActivosCount})` : ""}
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
              className={`hidden lg:flex shrink-0 items-center justify-center gap-2 px-3 min-h-11 rounded-lg border border-border text-sm font-medium text-foreground hover:bg-secondary/50 transition-colors ${focusRing}`}
              aria-label={sidebarCollapsed ? "Mostrar filtros" : "Ocultar filtros"}
              aria-expanded={!sidebarCollapsed}
              aria-controls="catalog-filter-sidebar"
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              {sidebarCollapsed ? "Mostrar filtros" : "Ocultar filtros"}
              {filtrosActivosCount > 0 ? ` (${filtrosActivosCount})` : ""}
            </button>
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground z-10 pointer-events-none" />
              <input
                type="text"
                placeholder="Buscar productos, marcas, rubros..."
                value={search}
                onChange={handleSearchChange}
                aria-label="Buscar productos, marcas, rubros"
                className={`w-full bg-card md:bg-card/60 md:backdrop-blur-sm border border-border rounded-2xl min-h-11 py-3 pl-12 pr-12 text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background transition ${isScrolled ? "shadow-lg shadow-black/10" : ""}`}
              />
              {search && (
                <button
                  onClick={() => { setSearch(""); setDebouncedSearch(""); }}
                  type="button"
                  className={`absolute right-0.5 top-1/2 -translate-y-1/2 size-11 flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition ${focusRing}`}
                  aria-label="Limpiar búsqueda"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Active filter chips */}
          {hasActiveFilters && (
            <div role="group" aria-label="Filtros activos" className="flex flex-nowrap md:flex-wrap items-center gap-2 mb-2 py-1 max-w-full overflow-x-auto md:overflow-visible">
              {[
                debouncedSearch ? { key: "q", label: `Búsqueda: "${debouncedSearch}"`, onRemove: () => { setSearch(""); setDebouncedSearch(""); } } : null,
                ...activeRubroChips.map(chip => ({ key: `r-${chip.id}`, label: `Categoría: ${chip.name}`, onRemove: () => handleToggleRubro(chip.id) })),
                ...activeViscosidadChips.map(chip => ({ key: `v-${chip.id}`, label: `Viscosidad: ${chip.name}`, onRemove: () => handleToggleViscosidad(chip.id) })),
                ...activeMarcaChips.map(chip => ({ key: `m-${chip.id}`, label: `Marca: ${chip.name}`, onRemove: () => handleToggleMarca(chip.id) })),
                stockFilter !== "stock" ? { key: "s", label: stockFilter === "todos" ? "Incluye sin stock" : "Solo sin stock", onRemove: () => handleStockChange("stock") } : null,
              ].filter(Boolean).map((chip) => (
                <button
                  key={chip!.key}
                  type="button"
                  onClick={chip!.onRemove}
                  aria-label={`Quitar filtro: ${chip!.label}`}
                  className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 min-h-11 rounded-full text-xs font-medium bg-primary/15 text-primary-text hover:bg-primary/25 transition-colors ${focusRing}`}
                >
                  {chip!.label}
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => { setSearch(""); setDebouncedSearch(""); handleClearAll(); }}
                className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1 px-3 min-h-11 rounded-full text-xs font-medium bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors ${focusRing}`}
              >
                <X className="w-3 h-3" aria-hidden="true" />
                Limpiar todo
              </button>
            </div>
          )}

          {(articulosLoading || marcasLoading || rubrosLoading || viscosidadesLoading) && (
            <div className="mb-2 overflow-hidden rounded-full h-1 bg-secondary">
              <div className="h-full w-1/3 bg-primary rounded-full animate-[indeterminate_1.5s_ease-in-out_infinite]" />
            </div>
          )}
          {viscosidadesError && <div className="mb-2 text-sm text-destructive">{viscosidadesError}</div>}
        </div>

        {/* Chips de viscosidad: fila deslizable, misma fuente que el filtro lateral */}
        {!sinDatosPorError && viscosidadesDisponibles.length > 0 && (
          <div role="group" aria-label="Filtrar por viscosidad" className="flex items-center gap-2 overflow-x-auto px-4 py-1 mb-2 snap-x">
            <span className="shrink-0 text-xs font-semibold text-muted-foreground">Viscosidad</span>
            {viscosidadesDisponibles.map((v) => {
              const activa = activeViscosidadIds.includes(v.id_viscosidad);
              return (
                <button
                  key={v.id_viscosidad}
                  type="button"
                  aria-pressed={activa}
                  onClick={() => handleToggleViscosidad(v.id_viscosidad)}
                  className={`shrink-0 snap-start whitespace-nowrap px-4 min-h-11 rounded-full text-sm font-medium border transition-colors ${focusRing} ${
                    activa
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card text-foreground border-border hover:border-primary/40"
                  }`}
                >
                  {v.descripcion}
                </button>
              );
            })}
          </div>
        )}

        {/* Results count */}
        <p className="text-sm text-muted-foreground mb-2 px-4 min-h-5" aria-live="polite" role="status">
          {!articulosLoading && !sinDatosPorError
            ? displayedArticulos.length > 0
              ? `Mostrando ${Math.min(paginatedArticulos.length, displayedArticulos.length)} de ${displayedArticulos.length} productos`
              : "0 productos encontrados"
            : ""}
        </p>

        {/* Product Grid */}
        <div id="product-grid" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6 px-4 py-4">
          {articulosLoading ? (
            Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="bg-card md:bg-card/60 border border-border rounded-xl p-3 sm:p-4">
                <Skeleton className="w-full aspect-square rounded-md mb-3" />
                <Skeleton className="h-4 w-3/4 mb-2" />
                <Skeleton className="h-4 w-1/2 mb-3" />
                <Skeleton className="h-5 w-24 mb-1" />
                <Skeleton className="h-3 w-16 mb-3" />
                <Skeleton className="h-11 w-full rounded-lg" />
              </div>
            ))
          ) : sinDatosPorError ? (
            <div role="alert" className="col-span-full flex flex-col items-center justify-center py-16 text-center">
              <CloudOff className="w-16 h-16 text-muted-foreground/50 mb-4" aria-hidden="true" />
              <h3 className="text-lg font-semibold text-foreground mb-1">No pudimos cargar los productos</h3>
              <p className="text-sm text-muted-foreground mb-4">Puede ser un problema de conexión. Probá de nuevo o consultanos por WhatsApp.</p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => refetchArticulos()}
                  disabled={articulosFetching}
                  className={`inline-flex items-center gap-2 px-5 min-h-11 rounded-full text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-60 ${focusRing}`}
                >
                  <RefreshCw className={`w-4 h-4 ${articulosFetching ? "animate-spin" : ""}`} aria-hidden="true" />
                  {articulosFetching ? "Reintentando..." : "Reintentar"}
                </button>
                <a
                  href={whatsappConsultaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-2 px-5 min-h-11 rounded-full text-sm font-medium bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90 transition-colors ${focusRing}`}
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  Consultá por WhatsApp
                </a>
              </div>
            </div>
          ) : paginatedArticulos.length > 0 ? (
            paginatedArticulos.map((art) => (
              <ArticleCard
                key={art.id_articulo}
                articulo={art}
                searchQuery={debouncedSearch}
                rankBadge={rankBadgeMap.get(art.id_articulo)}
                onOpen={setSelectedArticulo}
              />
            ))
          ) : (
            <div className="col-span-full flex flex-col items-center justify-center py-16 text-center">
              <PackageSearch className="w-16 h-16 text-muted-foreground/50 mb-4" aria-hidden="true" />
              <h3 className="text-lg font-semibold text-foreground mb-1">No se encontraron productos</h3>
              <p className="text-sm text-muted-foreground mb-3">Los filtros activos no devolvieron resultados</p>
              <button
                type="button"
                onClick={() => { setSearch(""); setDebouncedSearch(""); handleClearAll(); }}
                className={`px-5 min-h-11 rounded-full text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors ${focusRing}`}
              >
                Limpiar filtros
              </button>
            </div>
          )}
        </div>

        {/* Load more */}
        {hasMore && !articulosLoading && (
          <div className="flex justify-center mt-8 px-4 pb-8">
            <button
              ref={loadMoreButtonRef}
              onClick={() => {
                const scrollY = window.scrollY;
                setPage((p) => p + 1);
                requestAnimationFrame(() => { window.scrollTo({ top: scrollY, behavior: "instant" }); });
              }}
              className={`px-6 min-h-11 rounded-xl bg-secondary text-secondary-foreground hover:bg-secondary/80 text-sm font-medium transition-colors ${focusRing}`}
            >
              Cargar más productos ({displayedArticulos.length - paginatedArticulos.length} restantes)
            </button>
          </div>
        )}
      </main>
      </div>

      {/* Scroll to top (queda encima del botón flotante del asistente, abajo a la derecha) */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            type="button"
            aria-label="Volver arriba"
            className={`fixed right-5 ${ASISTENTE_HABILITADO ? "bottom-24" : "bottom-6"} z-50 flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-2xl ring-1 ring-primary/20 ${focusRing}`}
          >
            <ArrowUp className="h-5 w-5" />
          </motion.button>
        )}
      </AnimatePresence>

      <ProductModal
        articulo={selectedArticulo}
        isOpen={selectedArticulo !== null}
        onClose={() => setSelectedArticulo(null)}
        onPrev={handlePrevArticulo}
        onNext={handleNextArticulo}
        hasPrev={selectedIndex > 0}
        hasNext={selectedIndex < displayedArticulos.length - 1}
        rankBadge={selectedArticulo ? rankBadgeMap.get(selectedArticulo.id_articulo) : undefined}
      />
    </div>
  );
};

export default Catalogo;
