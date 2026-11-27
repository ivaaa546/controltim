import { describe, expect, it } from "vitest";
import { agruparPorCliente, aplicarAbono, calcularSaldo, type Cuenta } from "./cuenta";

const cuenta = (cambios: Partial<Cuenta> = {}): Cuenta => ({
  estado: "completada",
  total: 2500,
  pagado: 1000,
  ...cambios,
});

describe("saldo y abonos", () => {
  it("calcula el saldo como total menos pagos", () => {
    expect(calcularSaldo(cuenta())).toBe(1500);
  });

  it("no cobra una venta anulada", () => {
    expect(calcularSaldo(cuenta({ estado: "anulada" }))).toBe(0);
    expect(() => aplicarAbono(cuenta({ estado: "anulada" }), 100)).toThrow("anulada");
  });

  it("admite abonar una parte o todo el saldo", () => {
    expect(aplicarAbono(cuenta(), 500)).toBe(1000);
    expect(aplicarAbono(cuenta(), 1500)).toBe(0);
  });

  it.each([
    ["más que el saldo", cuenta(), 1501, "supera el saldo de 15.00"],
    ["cero", cuenta(), 0, "mayor que cero"],
    ["negativo", cuenta(), -100, "mayor que cero"],
    ["venta pagada", cuenta({ pagado: 2500 }), 1, "ya está pagada"],
  ])("rechaza: %s", (_, actual, monto, mensaje) => {
    expect(() => aplicarAbono(actual, monto)).toThrow(mensaje);
  });
});

describe("cuentas por cobrar", () => {
  const venta = (clienteId: string, saldo: number, dia: number) => ({
    clienteId,
    cliente: `Cliente ${clienteId}`,
    saldo,
    creadoEn: new Date(Date.UTC(2026, 10, dia)),
  });

  it("suma por cliente y ordena por la deuda más antigua", () => {
    const deudores = agruparPorCliente([
      venta("a", 500, 20),
      venta("b", 300, 5),
      venta("a", 250, 10),
      venta("c", 0, 1),
    ]);

    expect(deudores).toEqual([
      expect.objectContaining({ clienteId: "b", saldo: 300, ventas: 1 }),
      expect.objectContaining({
        clienteId: "a",
        saldo: 750,
        ventas: 2,
        desde: new Date(Date.UTC(2026, 10, 10)),
      }),
    ]);
  });
});
