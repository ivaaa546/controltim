import { describe, expect, it, vi } from "vitest";
import { crearVendedor, registrarNegocio } from "./altas";

function dependencias() {
  return {
    cuentas: { crear: vi.fn(async () => "u1"), eliminar: vi.fn(async () => {}) },
    membresias: {
      crearNegocioConAdmin: vi.fn(async () => {}),
      agregarVendedor: vi.fn(async () => {}),
    },
  };
}

const datos = { nombre: "Ana", correo: " Ana@Ejemplo.com ", clave: "clave-de-prueba" };

describe("altas de usuarios", () => {
  it("crea el negocio con su administrador y normaliza el correo", async () => {
    const deps = dependencias();
    await registrarNegocio({ ...datos, negocio: "Tienda" }, deps);
    expect(deps.cuentas.crear).toHaveBeenCalledWith({ ...datos, correo: "ana@ejemplo.com" });
    expect(deps.membresias.crearNegocioConAdmin).toHaveBeenCalledWith("Tienda", "u1");
  });

  it("ignora el rol y el negocio que lleguen en el formulario", async () => {
    const deps = dependencias();
    await crearVendedor("negocio-propio", { ...datos, rol: "admin", negocioId: "ajeno" }, deps);
    expect(deps.membresias.agregarVendedor).toHaveBeenCalledWith("negocio-propio", "u1");
    expect(deps.membresias.crearNegocioConAdmin).not.toHaveBeenCalled();
  });

  it("elimina la cuenta si no se puede crear la membresía", async () => {
    const deps = dependencias();
    deps.membresias.agregarVendedor.mockRejectedValue(new Error("fallo"));
    await expect(crearVendedor("n1", datos, deps)).rejects.toThrow("fallo");
    expect(deps.cuentas.eliminar).toHaveBeenCalledWith("u1");
  });

  it("no crea nada con datos no válidos", async () => {
    const deps = dependencias();
    await expect(crearVendedor("n1", { ...datos, clave: "corta" }, deps)).rejects.toThrow();
    expect(deps.cuentas.crear).not.toHaveBeenCalled();
  });
});
