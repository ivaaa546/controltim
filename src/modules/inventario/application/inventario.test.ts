import { describe, expect, it, vi } from "vitest";
import { nivelDeExistencias } from "../domain/movimiento";
import { productoNuevo } from "./productos";
import { registrarMovimiento, type UnidadDeInventario } from "./registrar-movimiento";

const PRODUCTO = "0198a000-0000-7000-8000-000000000001";

function enMemoria(existencias: number | null) {
  const guardar = vi.fn(async () => {});
  const unidad: UnidadDeInventario = (trabajo) =>
    trabajo({ bloquearExistencias: async () => existencias, guardar });
  return { unidad, guardar };
}

const movimiento = (tipo: string, cantidad: string, nota = "") => ({
  productoId: PRODUCTO,
  tipo,
  cantidad,
  nota,
});

describe("movimientos de inventario", () => {
  it("suma una entrada", async () => {
    const { unidad, guardar } = enMemoria(2000);
    await registrarMovimiento(movimiento("entrada", "1,5"), unidad);
    expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ cantidad: 1500 }));
  });

  it("convierte un conteo físico en la diferencia", async () => {
    const { unidad, guardar } = enMemoria(5000);
    await registrarMovimiento(movimiento("ajuste", "3", "Conteo"), unidad);
    expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ cantidad: -2000 }));
  });

  it.each([
    ["entrada en cero", movimiento("entrada", "0"), "mayor que cero"],
    ["cantidad negativa", movimiento("entrada", "-1"), "Cantidad"],
    ["ajuste sin motivo", movimiento("ajuste", "3"), "motivo"],
    ["ajuste sin diferencia", movimiento("ajuste", "5", "Conteo"), "nada que ajustar"],
    ["tipo reservado a ventas", movimiento("venta", "1"), ""],
  ])("rechaza: %s", async (_, datos, mensaje) => {
    const { unidad, guardar } = enMemoria(5000);
    await expect(registrarMovimiento(datos, unidad)).rejects.toThrow(mensaje);
    expect(guardar).not.toHaveBeenCalled();
  });

  it("rechaza un producto de otro negocio o inexistente", async () => {
    const { unidad } = enMemoria(null);
    await expect(registrarMovimiento(movimiento("entrada", "1"), unidad)).rejects.toThrow(
      "No se encontró",
    );
  });
});

describe("productos", () => {
  const datos = {
    codigo: " A1 ",
    codigoBarras: "",
    nombre: "Café",
    categoria: "",
    unidad: "libra",
    costo: "8",
    precio: "12,50",
    stockMinimo: "2",
    existenciasIniciales: "",
  };

  it("normaliza vacíos y coma decimal", () => {
    expect(productoNuevo.parse(datos)).toMatchObject({
      codigo: "A1",
      codigoBarras: null,
      categoria: null,
      precio: "12.50",
      existenciasIniciales: "0",
    });
  });

  it("rechaza precios con más de dos decimales", () => {
    expect(() => productoNuevo.parse({ ...datos, precio: "1.005" })).toThrow();
  });

  it("clasifica el nivel de existencias", () => {
    expect(nivelDeExistencias(0, 0)).toBe("agotado");
    expect(nivelDeExistencias(2000, 2000)).toBe("bajo");
    expect(nivelDeExistencias(2001, 2000)).toBe("normal");
  });
});
