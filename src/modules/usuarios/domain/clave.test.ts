import { describe, expect, it } from "vitest";
import { problemaDelCambio } from "./clave";

describe("cambio de contraseña", () => {
  it("acepta una contraseña nueva repetida igual", () => {
    expect(problemaDelCambio("clave-vieja", "clave-nueva", "clave-nueva")).toBeNull();
  });

  it.each([
    ["corta", "1234567", "1234567", "al menos 8"],
    ["larga", "a".repeat(129), "a".repeat(129), "demasiado larga"],
    ["mal repetida", "clave-nueva", "clave-nuevo", "no coinciden"],
    ["igual a la actual", "clave-vieja", "clave-vieja", "distinta"],
  ])("rechaza una %s", (_, nueva, repetida, mensaje) => {
    expect(problemaDelCambio("clave-vieja", nueva, repetida)).toContain(mensaje);
  });
});
