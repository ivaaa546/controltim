import { describe, expect, it } from "vitest";
import { alcanzaElEfectivo, calcularDiferencia, efectivoEsperado } from "./caja";

describe("caja", () => {
  it("espera el fondo, más lo que entró, menos lo que salió", () => {
    const arqueo = { fondo: 10000, cobrado: 5000, devuelto: 1000, entradas: 500, salidas: 2000 };
    expect(efectivoEsperado(arqueo)).toBe(12500);
  });

  it("no deja salir más efectivo del que hay", () => {
    expect(alcanzaElEfectivo(1000, 1000)).toBe(true);
    expect(alcanzaElEfectivo(1000, 1001)).toBe(false);
  });

  it("dice cuánto sobra o falta", () => {
    expect(calcularDiferencia(1050, 1000)).toBe(50);
    expect(calcularDiferencia(900, 1000)).toBe(-100);
  });
});
