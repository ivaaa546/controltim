import { describe, expect, it, vi } from "vitest";
import { configurarTope } from "./tope";

const dependencias = () => ({ guardar: vi.fn(async () => {}) });

describe("tope de descuento de los vendedores", () => {
  it.each([
    ["0", 0],
    ["7,5", 750],
    ["100", 10000],
  ])("guarda %s%%", async (texto, centesimas) => {
    const topes = dependencias();
    await configurarTope(texto, topes);
    expect(topes.guardar).toHaveBeenCalledWith(centesimas);
  });

  it.each(["100.01", "-5", "diez", ""])("rechaza %j", async (texto) => {
    const topes = dependencias();
    await expect(configurarTope(texto, topes)).rejects.toThrow("porcentaje");
    expect(topes.guardar).not.toHaveBeenCalled();
  });
});
