import { describe, expect, it } from "vitest";
import { calcularDescuento, exigirDentroDelTope } from "./descuento";

describe("descuento", () => {
  it("rebaja un monto o un porcentaje, redondeando al centavo", () => {
    expect(calcularDescuento(2500, { tipo: "monto", valor: 500 })).toBe(500);
    expect(calcularDescuento(2500, { tipo: "porcentaje", valor: 1000 })).toBe(250);
    expect(calcularDescuento(999, { tipo: "porcentaje", valor: 1250 })).toBe(125);
  });

  it("admite descontar todo", () => {
    expect(calcularDescuento(2500, { tipo: "porcentaje", valor: 10000 })).toBe(2500);
    expect(calcularDescuento(2500, { tipo: "monto", valor: 2500 })).toBe(2500);
  });

  it.each([
    ["negativo", "monto", -1, "negativo"],
    ["mayor que el total", "monto", 2501, "supera el total"],
    ["más del 100%", "porcentaje", 10001, "100%"],
  ] as const)("rechaza uno %s", (_, tipo, valor, mensaje) => {
    expect(() => calcularDescuento(2500, { tipo, valor })).toThrow(mensaje);
  });
});

describe("tope de descuento", () => {
  it("permite justo el porcentaje del tope aunque redondee hacia arriba", () => {
    const justo = calcularDescuento(1005, { tipo: "porcentaje", valor: 1000 });
    expect(() => exigirDentroDelTope(1005, justo, 1000)).not.toThrow();
    expect(() => exigirDentroDelTope(1005, justo + 1, 1000)).toThrow("máximo que puedes dar es 10%");
  });

  it("sin permiso no admite ningún descuento, pero sí vender sin él", () => {
    expect(() => exigirDentroDelTope(2500, 1, 0)).toThrow("No tienes permiso");
    expect(() => exigirDentroDelTope(2500, 0, 0)).not.toThrow();
  });

  it("no limita al administrador", () => {
    expect(() => exigirDentroDelTope(2500, 2500, null)).not.toThrow();
  });
});
