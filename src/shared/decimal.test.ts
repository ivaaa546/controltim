import { describe, expect, it } from "vitest";
import { aCentavos, deCentavos, deMilesimas } from "./decimal";

describe("decimales", () => {
  it("convierte sin errores de punto flotante", () => {
    expect(aCentavos("0.10") + aCentavos("0.20")).toBe(aCentavos("0.30"));
    expect(aCentavos("19.9")).toBe(1990);
    expect(deCentavos(5)).toBe("0.05");
    expect(deMilesimas(-1500)).toBe("-1.500");
  });

  it("rechaza texto no numérico o con demasiados decimales", () => {
    expect(() => aCentavos("1,50")).toThrow();
    expect(() => aCentavos("1.005")).toThrow();
  });
});
