import { describe, expect, it } from "vitest";
import { calcularDevolucion, saldoSinAbono, type CobroDeVenta } from "./anulacion";
import { sumarVigentes, type Cuenta } from "./cuenta";

const cobro = (id: string, monto: number, cambios: Partial<CobroDeVenta> = {}): CobroDeVenta => ({
  id,
  monto,
  esAbono: true,
  anulado: false,
  ...cambios,
});

describe("cobros anulados", () => {
  it("dejan de contar como pagados", () => {
    expect(sumarVigentes([cobro("a", 1000), cobro("b", 500, { anulado: true })])).toBe(1000);
  });
});

describe("anular una venta", () => {
  it("devuelve todo lo cobrado, tanto al vender como en abonos", () => {
    const cobros = [cobro("a", 1000, { esAbono: false }), cobro("b", 500)];
    expect(calcularDevolucion(cobros)).toEqual({ cobroIds: ["a", "b"], monto: 1500 });
  });

  it("no devuelve dos veces un abono ya anulado", () => {
    const cobros = [cobro("a", 1000), cobro("b", 500, { anulado: true })];
    expect(calcularDevolucion(cobros)).toEqual({ cobroIds: ["a"], monto: 1000 });
  });

  it("no devuelve nada si no se cobró", () => {
    expect(calcularDevolucion([])).toEqual({ cobroIds: [], monto: 0 });
  });
});

describe("anular un abono", () => {
  const cuenta: Cuenta = { estado: "completada", total: 2500, pagado: 2500 };

  it("vuelve a deber su monto", () => {
    expect(saldoSinAbono(cuenta, cobro("b", 500))).toBe(500);
  });

  it("no admite el dinero recibido al vender", () => {
    expect(() => saldoSinAbono(cuenta, cobro("a", 1000, { esAbono: false }))).toThrow(
      "anulando la venta",
    );
  });
});
