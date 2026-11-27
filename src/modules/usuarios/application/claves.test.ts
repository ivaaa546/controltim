import { describe, expect, it, vi } from "vitest";
import { restablecerClave } from "./claves";

const MIEMBRO = "0198a000-0000-7000-8000-000000000001";

const dependencias = () => ({ restablecerDeVendedor: vi.fn(async () => {}) });

describe("restablecer la contraseña de un vendedor", () => {
  it("usa el negocio de la sesión, no el del formulario", async () => {
    const claves = dependencias();
    const formulario = { miembroId: MIEMBRO, clave: "clave-de-prueba", negocioId: "ajeno" };
    await restablecerClave("negocio-propio", formulario, claves);
    expect(claves.restablecerDeVendedor).toHaveBeenCalledWith(
      "negocio-propio",
      MIEMBRO,
      "clave-de-prueba",
    );
  });

  it.each([
    ["una contraseña corta", { miembroId: MIEMBRO, clave: "corta" }],
    ["un vendedor no válido", { miembroId: "otro", clave: "clave-de-prueba" }],
  ])("rechaza %s", async (_, entrada) => {
    const claves = dependencias();
    await expect(restablecerClave("n1", entrada, claves)).rejects.toThrow();
    expect(claves.restablecerDeVendedor).not.toHaveBeenCalled();
  });
});
