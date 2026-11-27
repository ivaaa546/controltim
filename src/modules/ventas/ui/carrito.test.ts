import { describe, expect, it } from "vitest";
import { agregar, calcularCambio, problema, sumar, totalDelCarrito } from "./carrito";

const producto = (existencias: string, precio = "12.50") => ({
  id: "p1",
  codigo: "A1",
  codigoBarras: null,
  nombre: "Café",
  unidad: "libra",
  precio,
  existencias,
});

describe("carrito", () => {
  it("acumula en una sola línea el producto repetido", () => {
    const lineas = agregar(agregar([], producto("5.000")), producto("5.000"));
    expect(lineas).toHaveLength(1);
    expect(lineas[0].cantidad).toBe("2");
    expect(totalDelCarrito(lineas)).toBe(2500);
  });

  it("agrega lo que queda si hay menos de una unidad", () => {
    expect(agregar([], producto("0.500"))[0].cantidad).toBe("0.5");
    expect(agregar([], producto("0.000"))).toEqual([]);
  });

  it("avisa cuando se pide más de lo que hay", () => {
    const lineas = agregar(agregar([], producto("1.000")), producto("1.000"));
    expect(problema(lineas[0])).toBe("Solo hay 1");
  });

  it("no baja a cero con el botón de restar", () => {
    const lineas = agregar([], producto("5.000"));
    expect(sumar(lineas, "p1", -1)[0].cantidad).toBe("1");
  });

  it("calcula con cantidades decimales escritas con coma", () => {
    const lineas = [{ producto: producto("5.000"), cantidad: "1,5" }];
    expect(totalDelCarrito(lineas)).toBe(1875);
    expect(problema(lineas[0])).toBeNull();
  });

  it("calcula el cambio", () => {
    expect(calcularCambio(1875, "20")).toBe(125);
    expect(calcularCambio(1875, "")).toBe(0);
    expect(calcularCambio(1875, "18")).toBe(-75);
    expect(calcularCambio(1875, "veinte")).toBeNull();
  });
});
