import { describe, expect, it, vi } from "vitest";
import type { FilaImportada } from "../domain/importacion";
import { importarProductos, revisarFilas, type RepositorioDeImportacion } from "./importar-productos";
import type { ProductoNuevo } from "./productos";

const fila = (
  numero: number,
  cambios: Partial<FilaImportada["datos"]> = {},
): FilaImportada => ({
  fila: numero,
  datos: {
    codigo: `C${numero}`,
    codigoBarras: "",
    nombre: "Café",
    categoria: "",
    unidad: "unidad",
    costo: "1",
    precio: "2,50",
    stockMinimo: "0",
    existenciasIniciales: "4",
    ...cambios,
  },
});

function enMemoria(existentes: string[] = []) {
  const crearLosNuevos = vi.fn<RepositorioDeImportacion["crearLosNuevos"]>(
    async (productos: ProductoNuevo[]) =>
      productos.map((p) => p.codigo).filter((codigo) => !existentes.includes(codigo)),
  );
  return { crearLosNuevos };
}

describe("revisar filas", () => {
  it("separa las que sirven de las que hay que corregir", () => {
    const { validas, problemas } = revisarFilas([
      fila(2),
      fila(3, { precio: "gratis" }),
      fila(4, { codigo: "C2" }),
      fila(5, { codigoBarras: "123" }),
      fila(6, { codigoBarras: "123" }),
    ]);
    expect(validas.map((v) => v.fila)).toEqual([2, 5]);
    expect(problemas).toEqual([
      { fila: 3, motivo: expect.stringContaining("Precio") },
      { fila: 4, motivo: expect.stringContaining("repetido") },
      { fila: 6, motivo: expect.stringContaining("barras") },
    ]);
  });
});

describe("importar productos", () => {
  it("crea los válidos con el formato del catálogo", async () => {
    const repositorio = enMemoria();
    await expect(importarProductos([fila(2)], repositorio)).resolves.toEqual({
      creados: 1,
      problemas: [],
    });
    expect(repositorio.crearLosNuevos).toHaveBeenCalledWith([
      expect.objectContaining({ precio: "2.50", codigoBarras: null, existenciasIniciales: "4" }),
    ]);
  });

  it("informa de los que ya existían sin tocarlos", async () => {
    await expect(importarProductos([fila(2), fila(3)], enMemoria(["C2"]))).resolves.toEqual({
      creados: 1,
      problemas: [{ fila: 2, motivo: expect.stringContaining("Ya existe") }],
    });
  });

  it("no toca la base si ninguna fila sirve", async () => {
    const repositorio = enMemoria();
    await importarProductos([fila(2, { nombre: "" })], repositorio);
    expect(repositorio.crearLosNuevos).not.toHaveBeenCalled();
  });

  it.each([
    ["no es una lista", "hola"],
    ["está vacío", []],
    ["pasa del máximo", Array.from({ length: 501 }, (_, i) => fila(i + 2))],
  ])("rechaza un lote que %s", async (_, entrada) => {
    const repositorio = enMemoria();
    await expect(importarProductos(entrada, repositorio)).rejects.toThrow();
    expect(repositorio.crearLosNuevos).not.toHaveBeenCalled();
  });
});
