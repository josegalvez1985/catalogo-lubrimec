import { useId, useState } from "react";
import { ChevronDown, X, SlidersHorizontal, PanelLeftClose } from "lucide-react";

type ExpandedSections = {
  rubro: boolean;
  viscosidad: boolean;
  marca: boolean;
};

/* ---------- Sidebar desktop (radios, secciones colapsables) ---------- */
function FilterSection({
  title,
  items,
  activeIds,
  onToggleId,
  onClear,
  getLabel,
  expanded,
  onToggle,
  loading,
}: {
  title: string;
  section: keyof ExpandedSections;
  items: any[];
  activeIds: number[];
  onToggleId: (id: number) => void;
  onClear: () => void;
  getLabel: (item: any) => string;
  expanded: boolean;
  onToggle: () => void;
  loading: boolean;
}) {
  const panelId = useId();
  return (
    <div className="border-b border-border pb-4">
      <h3 className="font-semibold text-foreground">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={panelId}
          className="w-full min-h-11 flex items-center justify-between py-3 px-0 hover:text-primary-text transition-colors rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {title}
          <span aria-hidden="true" style={{ transform: `rotate(${expanded ? 0 : -90}deg)`, transition: "transform 0.2s" }}>
            <ChevronDown className="w-4 h-4" />
          </span>
        </button>
      </h3>

      {expanded && (
        <div id={panelId} className="space-y-2">
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground p-2">
              {loading ? "Cargando..." : "Sin opciones con los filtros elegidos"}
            </p>
          ) : (
            <>
              <label className="flex items-center gap-3 p-2 rounded-lg hover:bg-secondary/50 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={activeIds.length === 0}
                  onChange={onClear}
                  className="w-4 h-4 cursor-pointer accent-primary"
                />
                <span className="text-sm text-muted-foreground">Todas</span>
              </label>

              {items.map((item) => {
                const itemId = item.id_rubro ?? item.id_viscosidad ?? item.id_marca;
                return (
                  <label
                    key={itemId}
                    className="flex items-center gap-3 p-2 rounded-lg hover:bg-secondary/50 cursor-pointer transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={activeIds.includes(itemId)}
                      onChange={() => onToggleId(itemId)}
                      className="w-4 h-4 cursor-pointer accent-primary"
                    />
                    <span className="text-sm text-foreground">{getLabel(item)}</span>
                  </label>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Grupo de chips (bottom sheet móvil) ---------- */
function ChipGroup({
  title,
  items,
  activeIds,
  onToggleId,
  onClear,
  getLabel,
  loading,
}: {
  title: string;
  items: any[];
  activeIds: number[];
  onToggleId: (id: number) => void;
  onClear: () => void;
  getLabel: (item: any) => string;
  loading: boolean;
}) {
  const chipClass = (active: boolean) =>
    `px-4 py-2 min-h-11 rounded-full text-sm font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
      active
        ? "bg-primary text-primary-foreground border-primary"
        : "bg-card/60 text-foreground border-border hover:border-primary/40"
    }`;

  return (
    <div>
      <h3 className="font-semibold text-foreground mb-3">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {loading ? "Cargando..." : "Sin opciones con los filtros elegidos"}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button onClick={onClear} className={chipClass(activeIds.length === 0)}>
            Todas
          </button>
          {items.map((item) => {
            const itemId = item.id_rubro ?? item.id_viscosidad ?? item.id_marca;
            return (
              <button key={itemId} onClick={() => onToggleId(itemId)} className={chipClass(activeIds.includes(itemId))}>
                {getLabel(item)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface FilterSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  rubros: Array<{ id_rubro: number; descripcion_rubro: string }>;
  viscosidades: Array<{ id_viscosidad: number; descripcion: string }>;
  marcas: Array<{ id_marca: number; descripcion_marca: string }>;
  activeRubroIds: number[];
  activeViscosidadIds: number[];
  activeMarcaIds: number[];
  onToggleRubro: (id: number) => void;
  onToggleViscosidad: (id: number) => void;
  onToggleMarca: (id: number) => void;
  onClearRubros: () => void;
  onClearViscosidades: () => void;
  onClearMarcas: () => void;
  stockFilter: "todos" | "stock" | "sin";
  onStockChange: (val: "todos" | "stock" | "sin") => void;
  onClearAll: () => void;
  resultCount?: number;
  loading?: boolean;
}

const STOCK_OPTIONS: Array<{ value: "todos" | "stock" | "sin"; label: string }> = [
  { value: "todos", label: "Todos" },
  { value: "stock", label: "Con stock" },
  { value: "sin", label: "Sin stock" },
];

export default function FilterSidebar({
  isOpen,
  onClose,
  rubros,
  viscosidades,
  marcas,
  activeRubroIds,
  activeViscosidadIds,
  activeMarcaIds,
  onToggleRubro,
  onToggleViscosidad,
  onToggleMarca,
  onClearRubros,
  onClearViscosidades,
  onClearMarcas,
  stockFilter,
  onStockChange,
  onClearAll,
  resultCount,
  loading = false,
}: FilterSidebarProps) {
  const [expandedSections, setExpandedSections] = useState({
    rubro: true,
    viscosidad: true,
    marca: true,
  });
  const [collapsed, setCollapsed] = useState(false);

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const hasActiveFilters = activeRubroIds.length > 0 || activeViscosidadIds.length > 0 || activeMarcaIds.length > 0 || stockFilter !== "stock";

  return (
    <>
      {/* ===================== MÓVIL: bottom sheet ===================== */}
      {/* Overlay */}
      <div
        onClick={onClose}
        className={`fixed inset-0 bg-black/50 z-40 lg:hidden transition-opacity ${
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      />

      {/* Sheet */}
      <div
        className={`fixed inset-x-0 bottom-0 z-50 lg:hidden bg-card rounded-t-[2.5rem] border-t border-border shadow-2xl flex flex-col max-h-[85vh] transition-[transform,visibility] duration-300 ${
          isOpen ? "translate-y-0" : "translate-y-full invisible"
        }`}
      >
        {/* Header sticky con barra de arrastre + cerrar */}
        <div className="shrink-0 pt-3 pb-3 px-6 border-b border-border">
          <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-border" />
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-foreground">Filtros</h2>
            <button
              onClick={onClose}
              className="size-11 -mr-2 flex items-center justify-center hover:bg-secondary/50 rounded-lg transition-colors text-muted-foreground hover:text-foreground"
              aria-label="Cerrar filtros"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Contenido scrollable (chips) */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <div>
            <h3 className="font-semibold text-foreground mb-3">Stock</h3>
            <div className="flex flex-wrap gap-2">
              {STOCK_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => onStockChange(opt.value)}
                  className={`px-4 py-2 min-h-11 rounded-full text-sm font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                    stockFilter === opt.value
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card/60 text-foreground border-border hover:border-primary/40"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <ChipGroup title="Categorías" items={rubros} activeIds={activeRubroIds} onToggleId={onToggleRubro} onClear={onClearRubros} getLabel={(i) => i.descripcion_rubro} loading={loading} />
          <ChipGroup title="Viscosidad" items={viscosidades} activeIds={activeViscosidadIds} onToggleId={onToggleViscosidad} onClear={onClearViscosidades} getLabel={(i) => i.descripcion} loading={loading} />
          <ChipGroup title="Marca" items={marcas} activeIds={activeMarcaIds} onToggleId={onToggleMarca} onClear={onClearMarcas} getLabel={(i) => i.descripcion_marca} loading={loading} />
        </div>

        {/* Barra de acción fija */}
        <div className="shrink-0 flex items-center gap-3 px-6 py-4 border-t border-border">
          {hasActiveFilters && (
            <button
              onClick={onClearAll}
              className="px-5 py-3 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80 text-sm font-medium transition-colors"
            >
              Limpiar
            </button>
          )}
          <button
            onClick={onClose}
            className="flex-1 px-5 py-3 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-semibold transition-colors"
          >
            {resultCount != null ? `Ver ${resultCount} resultados` : "Ver resultados"}
          </button>
        </div>
      </div>

      {/* ===================== DESKTOP: sidebar lateral ===================== */}
      {collapsed && (
        <button
          onClick={() => setCollapsed(false)}
          className="hidden lg:flex items-center gap-2 self-start mt-4 ml-2 px-4 py-2 rounded-full bg-card/60 backdrop-blur-md border border-border text-foreground hover:border-primary/40 hover:text-primary-text text-sm font-medium transition-colors shadow-sm"
          aria-label="Mostrar filtros"
        >
          <SlidersHorizontal className="w-4 h-4" />
          Mostrar filtros
        </button>
      )}

      <aside
        className={`hidden lg:block relative w-72 bg-card/60 backdrop-blur-md border border-border rounded-2xl m-4 overflow-y-auto ${
          collapsed ? "lg:hidden" : ""
        }`}
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-foreground">Filtros</h2>
            <button
              onClick={() => setCollapsed(true)}
              className="p-2 hover:bg-secondary/50 rounded-lg transition-colors text-muted-foreground hover:text-foreground"
              aria-label="Ocultar filtros"
            >
              <PanelLeftClose className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-4">
            <div className="border-b border-border pb-4">
              <h3 className="font-semibold text-foreground py-3">Stock</h3>
              <div className="space-y-2">
                {STOCK_OPTIONS.map((opt) => (
                  <label key={opt.value} className="flex items-center gap-3 p-2 rounded-lg hover:bg-secondary/50 cursor-pointer transition-colors">
                    <input
                      type="radio"
                      name="stock"
                      checked={stockFilter === opt.value}
                      onChange={() => onStockChange(opt.value)}
                      className="w-4 h-4 cursor-pointer accent-primary"
                    />
                    <span className={`text-sm ${opt.value === "todos" ? "text-muted-foreground" : "text-foreground"}`}>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <FilterSection title="Categorías" section="rubro" items={rubros} activeIds={activeRubroIds} onToggleId={onToggleRubro} onClear={onClearRubros} getLabel={(i) => i.descripcion_rubro} expanded={expandedSections.rubro} onToggle={() => toggleSection("rubro")} loading={loading} />
            <FilterSection title="Viscosidad" section="viscosidad" items={viscosidades} activeIds={activeViscosidadIds} onToggleId={onToggleViscosidad} onClear={onClearViscosidades} getLabel={(i) => i.descripcion} expanded={expandedSections.viscosidad} onToggle={() => toggleSection("viscosidad")} loading={loading} />
            <FilterSection title="Marca" section="marca" items={marcas} activeIds={activeMarcaIds} onToggleId={onToggleMarca} onClear={onClearMarcas} getLabel={(i) => i.descripcion_marca} expanded={expandedSections.marca} onToggle={() => toggleSection("marca")} loading={loading} />
          </div>

          {hasActiveFilters && (
            <button
              onClick={onClearAll}
              className="w-full mt-6 px-4 py-2 rounded-full bg-primary/10 text-primary-text hover:bg-primary/20 text-sm font-medium transition-colors"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
