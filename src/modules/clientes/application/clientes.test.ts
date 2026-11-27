import { describe, expect, it, vi } from "vitest";
import { actualizarCliente, crearCliente, type RepositorioDeClientes } from "./clientes";

const CLIENTE = "0198a000-0000-7000-8000-000000000001";

function repositorio(existe = true) {
  return {
    crear: vi.fn<RepositorioDeClientes["crear"]>(async () => {}),
    actualizar: vi.fn<RepositorioDeClientes["actualizar"]>(async () => existe),
  };
}

const datos = { nombre: "  Ana   López ", identificacionFiscal: "", telefono: " 5555 1234 " };

describe("clientes", () => {
  it("normaliza los espacios y los campos vacíos al crear", async () => {
    const repo = repositorio();
    await crearCliente(datos, repo);
    expect(repo.crear).toHaveBeenCalledWith({
      nombre: "Ana López",
      identificacionFiscal: null,
      telefono: "5555 1234",
    });
  });

  it.each([
    ["sin nombre", { ...datos, nombre: "   " }, "nombre"],
    ["nombre demasiado largo", { ...datos, nombre: "a".repeat(121) }, "largo"],
    ["teléfono demasiado largo", { ...datos, telefono: "1".repeat(31) }, "teléfono"],
  ])("rechaza: %s", async (_, entrada, mensaje) => {
    const repo = repositorio();
    await expect(crearCliente(entrada, repo)).rejects.toThrow(mensaje);
    expect(repo.crear).not.toHaveBeenCalled();
  });

  it("actualiza un cliente del negocio", async () => {
    const repo = repositorio();
    await actualizarCliente(CLIENTE, datos, repo);
    expect(repo.actualizar).toHaveBeenCalledWith(
      CLIENTE,
      expect.objectContaining({ nombre: "Ana López" }),
    );
  });

  it("rechaza un cliente de otro negocio o inexistente", async () => {
    await expect(actualizarCliente(CLIENTE, datos, repositorio(false))).rejects.toThrow(
      "No se encontró",
    );
  });
});
