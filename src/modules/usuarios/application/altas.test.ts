import { describe, expect, it, vi } from "vitest";
import { crearVendedor, registrarNegocio } from "./altas";

function dependencias() {
  return {
    cuentas: {
      crear: vi.fn(async () => "u1"),
      eliminar: vi.fn(async () => {}),
      confirmar: vi.fn(async () => {}),
      pedirConfirmacion: vi.fn(async () => {}),
    },
    membresias: {
      crearNegocioConAdmin: vi.fn(async () => {}),
      agregarVendedor: vi.fn(async () => {}),
    },
    registro: {
      abierto: vi.fn(() => true),
      permitir: vi.fn(async () => true),
      pideConfirmacion: vi.fn(() => false),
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

  it("sin correo configurado, la cuenta queda lista para ingresar", async () => {
    const deps = dependencias();
    await expect(registrarNegocio({ ...datos, negocio: "Tienda" }, deps)).resolves.toEqual({
      confirmar: false,
    });
    expect(deps.cuentas.confirmar).toHaveBeenCalledWith("u1");
    expect(deps.cuentas.pedirConfirmacion).not.toHaveBeenCalled();
  });

  it("con correo configurado, pide confirmar antes de ingresar", async () => {
    const deps = dependencias();
    deps.registro.pideConfirmacion.mockReturnValue(true);
    await expect(registrarNegocio({ ...datos, negocio: "Tienda" }, deps)).resolves.toEqual({
      confirmar: true,
    });
    expect(deps.cuentas.pedirConfirmacion).toHaveBeenCalledWith("ana@ejemplo.com");
    expect(deps.cuentas.confirmar).not.toHaveBeenCalled();
  });

  it("no pide al vendedor que confirme su correo", async () => {
    const deps = dependencias();
    deps.registro.pideConfirmacion.mockReturnValue(true);
    await crearVendedor("n1", datos, deps);
    expect(deps.cuentas.confirmar).toHaveBeenCalledWith("u1");
    expect(deps.cuentas.pedirConfirmacion).not.toHaveBeenCalled();
  });

  it("no registra negocios con el registro cerrado", async () => {
    const deps = dependencias();
    deps.registro.abierto.mockReturnValue(false);
    await expect(registrarNegocio({ ...datos, negocio: "Tienda" }, deps)).rejects.toThrow(
      "cerrado",
    );
    expect(deps.cuentas.crear).not.toHaveBeenCalled();
  });

  it("frena cuando se crearon demasiadas cuentas", async () => {
    const deps = dependencias();
    deps.registro.permitir.mockResolvedValue(false);
    await expect(registrarNegocio({ ...datos, negocio: "Tienda" }, deps)).rejects.toThrow(
      "demasiadas",
    );
    expect(deps.cuentas.crear).not.toHaveBeenCalled();
  });

  it("no gasta intentos de registro con datos no válidos", async () => {
    const deps = dependencias();
    await expect(registrarNegocio({ ...datos, negocio: "" }, deps)).rejects.toThrow();
    expect(deps.registro.permitir).not.toHaveBeenCalled();
  });

  it("no crea nada con datos no válidos", async () => {
    const deps = dependencias();
    await expect(crearVendedor("n1", { ...datos, clave: "corta" }, deps)).rejects.toThrow();
    expect(deps.cuentas.crear).not.toHaveBeenCalled();
  });
});
