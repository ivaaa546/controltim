import { describe, expect, it } from "vitest";
import {
  agregar,
  calcularCambio,
  pagosAlVender,
  problema,
  sumar,
  totalDelCarrito,
} from "./carrito";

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

  it("arma el pago según cuánto se cobra", () => {
    expect(pagosAlVender("todo", 2500, "", "tarjeta")).toEqual([
      { metodo: "tarjeta", monto: 2500 },
    ]);
    expect(pagosAlVender("parte", 2500, "10,50", "efectivo")).toEqual([
      { metodo: "efectivo", monto: 1050 },
    ]);
    expect(pagosAlVender("nada", 2500, "10", "efectivo")).toEqual([]);
    expect(pagosAlVender("todo", 0, "", "efectivo")).toEqual([]);
  });

  it.each(["", "0", "25.01", "diez", "1.005"])("no acepta como pago parcial %j", (parte) => {
    expect(pagosAlVender("parte", 2500, parte, "efectivo")).toBeNull();
  });

  it("calcula el cambio", () => {
    expect(calcularCambio(1875, "20")).toBe(125);
    expect(calcularCambio(1875, "")).toBe(0);
    expect(calcularCambio(1875, "18")).toBe(-75);
    expect(calcularCambio(1875, "veinte")).toBeNull();
  });
});
