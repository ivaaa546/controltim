import { describe, expect, it } from "vitest";
import {
  resumirInventario,
  resumirProductos,
  type ProductoEnExistencia,
  type ProductoVendido,
} from "./reporte";

const vendido = (nombre: string, cambios: Partial<ProductoVendido> = {}): ProductoVendido => ({
  nombre,
  unidad: "unidad",
  cantidad: 1000,
  vendido: 1000,
  costo: 600,
  sinCosto: false,
  ...cambios,
});

describe("productos vendidos", () => {
  it("calcula ganancia y margen, y ordena por importe", () => {
    const resumen = resumirProductos([
      vendido("Pan"),
      vendido("Café", { vendido: 2000, costo: 1500 }),
    ]);
    expect(resumen).toMatchObject({ vendido: 3000, costo: 2100, ganancia: 900, margen: 30 });
    expect(resumen.masVendidos.map((p) => [p.nombre, p.ganancia])).toEqual([
      ["Café", 500],
      ["Pan", 400],
    ]);
  });

  it("admite pérdida y avisa de productos sin costo", () => {
    expect(resumirProductos([vendido("Pan", { costo: 1200 })])).toMatchObject({
      ganancia: -200,
      margen: -20,
    });
    expect(resumirProductos([vendido("Pan", { costo: 0, sinCosto: true })]).sinCosto).toBe(1);
  });

  it("resta los descuentos de lo vendido y de la ganancia", () => {
    const resumen = resumirProductos([vendido("Pan")], 100);
    expect(resumen).toMatchObject({ vendido: 900, ganancia: 300, margen: 33.3 });
  });

  it("no calcula margen sin ventas", () => {
    expect(resumirProductos([])).toMatchObject({ vendido: 0, ganancia: 0, margen: null });
  });
});

const producto = (
  nombre: string,
  cambios: Partial<ProductoEnExistencia> = {},
): ProductoEnExistencia => ({
  id: nombre,
  nombre,
  unidad: "unidad",
  activo: true,
  existencias: 10000,
  minimo: 2000,
  costo: 500,
  precio: 800,
  ...cambios,
});

describe("inventario", () => {
  it("valora las existencias al costo y al precio, con cantidades fraccionarias", () => {
    const resumen = resumirInventario([
      producto("Pan"),
      producto("Queso", { existencias: 2500, costo: 333, precio: 401, activo: false }),
    ]);
    expect(resumen).toMatchObject({ alCosto: 5833, alPrecio: 9003 });
  });

  it("lista los activos agotados o bajos, primero los que menos tienen", () => {
    const resumen = resumirInventario([
      producto("Normal"),
      producto("Bajo", { existencias: 2000 }),
      producto("Agotado", { existencias: 0 }),
      producto("Retirado", { existencias: 0, activo: false }),
    ]);
    expect(resumen.porAgotarse.map((p) => p.nombre)).toEqual(["Agotado", "Bajo"]);
  });
});
