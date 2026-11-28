import { describe, expect, it } from "vitest";
import { nombreDeNegocio } from "./nombre";

describe("nombre del negocio", () => {
  it("quita los espacios de los extremos", () => {
    expect(nombreDeNegocio.parse("  Tienda La Esquina  ")).toBe("Tienda La Esquina");
  });

  it.each([
    ["vacío", "", "Escribe el nombre"],
    ["de solo espacios", "     ", "Escribe el nombre"],
    ["de una letra", "A", "Escribe el nombre"],
    ["de más de 80 caracteres", "a".repeat(81), "demasiado largo"],
  ])("rechaza uno %s", (_, nombre, mensaje) => {
    expect(nombreDeNegocio.safeParse(nombre).error?.issues[0].message).toContain(mensaje);
  });
});
