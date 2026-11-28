import { describe, expect, it } from "vitest";
import { leerHoja, MAXIMO_DE_FILAS } from "./importacion";

const encabezados = ["Código", "Código de barras", "Nombre", "Precio", "Costo", "Existencias"];

describe("leer una hoja de productos", () => {
  it("convierte las filas y completa lo que falta", () => {
    const [fila] = leerHoja([encabezados, ["A1", 7501234567890, " Café ", 12.5, null, 3]]);
    expect(fila).toEqual({
      fila: 2,
      datos: {
        codigo: "A1",
        codigoBarras: "7501234567890",
        nombre: "Café",
        categoria: "",
        unidad: "unidad",
        costo: "0",
        precio: "12.5",
        stockMinimo: "0",
        existenciasIniciales: "3",
      },
    });
  });

  it("reconoce encabezados en otro orden, sin acentos o con otro nombre", () => {
    const [fila] = leerHoja([
      ["PRECIO DE VENTA", "producto", "codigo", "Stock"],
      [10, "Pan", 15, 0],
    ]);
    expect(fila.datos).toMatchObject({
      codigo: "15",
      nombre: "Pan",
      precio: "10",
      existenciasIniciales: "0",
    });
  });

  it("quita el ruido de los decimales de Excel pero no redondea datos", () => {
    const filas = leerHoja([
      ["Código", "Nombre", "Precio"],
      ["a", "Uno", 0.1 + 0.2],
      ["b", "Dos", 1.005],
      ["c", "Tres", "12,50"],
    ]);
    expect(filas.map((f) => f.datos.precio)).toEqual(["0.3", "1.005", "12,50"]);
  });

  it("salta las filas vacías y conserva el número de fila", () => {
    const filas = leerHoja([
      ["Código", "Nombre", "Precio"],
      [null, "", null],
      ["a", "Uno", 1],
    ]);
    expect(filas.map((f) => f.fila)).toEqual([3]);
  });

  it("avisa de las columnas obligatorias que faltan", () => {
    expect(() => leerHoja([["Nombre"], ["Pan"]])).toThrow("Código, Precio");
  });

  it("rechaza una hoja sin productos o demasiado grande", () => {
    const titulos = ["Código", "Nombre", "Precio"];
    expect(() => leerHoja([titulos])).toThrow("no tiene productos");
    const muchas = Array.from({ length: MAXIMO_DE_FILAS + 1 }, (_, i) => [i, "x", 1]);
    expect(() => leerHoja([titulos, ...muchas])).toThrow("como máximo");
  });
});
