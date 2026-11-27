import { describe, expect, it } from "vitest";
import {
  calcularDevolucion,
  saldoSinAbono,
  saleDeLaCaja,
  type CobroDeVenta,
} from "./anulacion";
import { sumarVigentes, type Cuenta } from "./cuenta";

const cobro = (id: string, monto: number, cambios: Partial<CobroDeVenta> = {}): CobroDeVenta => ({
  id,
  monto,
  metodo: "efectivo",
  turnoId: "turno-1",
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
    expect(calcularDevolucion(cobros)).toEqual({ cobros, monto: 1500, efectivo: 1500 });
  });

  it("separa lo que sale de la caja", () => {
    const cobros = [cobro("a", 1000), cobro("b", 500, { metodo: "tarjeta" })];
    expect(calcularDevolucion(cobros)).toMatchObject({ monto: 1500, efectivo: 1000 });
  });

  it("no devuelve dos veces un abono ya anulado", () => {
    const cobros = [cobro("a", 1000), cobro("b", 500, { anulado: true })];
    expect(calcularDevolucion(cobros)).toEqual({
      cobros: [cobros[0]],
      monto: 1000,
      efectivo: 1000,
    });
  });

  it("no devuelve nada si no se cobró", () => {
    expect(calcularDevolucion([])).toEqual({ cobros: [], monto: 0, efectivo: 0 });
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

describe("efectivo al anular un abono", () => {
  it("descuenta solo el del turno abierto, sin preguntar", () => {
    expect(saleDeLaCaja(cobro("a", 500), "turno-1", undefined)).toBe(true);
    expect(saleDeLaCaja(cobro("a", 500), "turno-1", false)).toBe(true);
  });

  it.each([
    ["de un turno cerrado", cobro("a", 500), "turno-2"],
    ["anterior a la caja", cobro("a", 500, { turnoId: null }), "turno-1"],
    ["con la caja cerrada", cobro("a", 500, { turnoId: null }), null],
  ])("pregunta si se entrega el abono %s", (_, abono, abierto) => {
    expect(() => saleDeLaCaja(abono, abierto, undefined)).toThrow("Indica si entregas");
    expect(saleDeLaCaja(abono, abierto, true)).toBe(true);
    expect(saleDeLaCaja(abono, abierto, false)).toBe(false);
  });

  it("no toca la caja si no fue en efectivo", () => {
    const abono = cobro("a", 500, { metodo: "transferencia", turnoId: null });
    expect(saleDeLaCaja(abono, "turno-1", true)).toBe(false);
  });
});
