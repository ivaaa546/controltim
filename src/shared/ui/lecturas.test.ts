import { describe, expect, it } from "vitest";
import { filtrarRepetidas } from "./lecturas";

describe("lecturas de la cámara", () => {
  it("cuenta una vez el código que sigue a la vista", () => {
    const esNueva = filtrarRepetidas(1000);
    expect([0, 200, 900, 1800, 2700].map((t) => esNueva("123", t))).toEqual([
      true,
      false,
      false,
      false,
      false,
    ]);
  });

  it("lo cuenta de nuevo si se apartó y volvió", () => {
    const esNueva = filtrarRepetidas(1000);
    esNueva("123", 0);
    expect(esNueva("123", 1001)).toBe(true);
  });

  it("distingue códigos diferentes", () => {
    const esNueva = filtrarRepetidas(1000);
    esNueva("123", 0);
    expect(esNueva("456", 100)).toBe(true);
    expect(esNueva("123", 200)).toBe(false);
  });
});
