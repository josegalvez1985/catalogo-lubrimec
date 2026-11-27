import { describe, it, expect } from "vitest";
import { normalizarViscosidad, conPrecioWeb } from "@/hooks/useArticulos";
import { DESCUENTO_PORCENTAJE } from "@/lib/config";

describe("normalizarViscosidad", () => {
  it("unifica mayúsculas, espacios y guiones", () => {
    expect(normalizarViscosidad("20w50")).toBe("20w50");
    expect(normalizarViscosidad("20W-50")).toBe("20w50");
    expect(normalizarViscosidad("20 w 50")).toBe("20w50");
  });

  it("tolera null y undefined", () => {
    expect(normalizarViscosidad(null)).toBe("");
    expect(normalizarViscosidad(undefined)).toBe("");
  });

  it("permite buscar dentro de una descripción normalizada", () => {
    expect(normalizarViscosidad("Aceite Motor 20W-50 Sintético").includes(normalizarViscosidad("20 w 50"))).toBe(true);
  });
});

describe("conPrecioWeb", () => {
  it("aplica el descuento y conserva el precio de lista", () => {
    const r = conPrecioWeb({ id_articulo: 1, descripcion_articulo: "x", precio: 100000 });
    expect(r.precioLista).toBe(100000);
    expect(r.precio).toBe(Math.round(100000 * (1 - DESCUENTO_PORCENTAJE / 100)));
  });

  it("no inventa precio si no hay", () => {
    const r = conPrecioWeb({ id_articulo: 1, descripcion_articulo: "x", precio: null });
    expect(r.precio).toBeNull();
    expect(r.precioLista).toBeNull();
  });
});
