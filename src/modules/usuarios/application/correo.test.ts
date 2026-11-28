import { describe, expect, it, vi } from "vitest";
import type { Contador } from "../domain/intentos";
import { cambiarCorreo } from "./correo";

const quien = { usuarioId: "u1", correo: "actual@ejemplo.test" };
const entrada = { correo: "nuevo@ejemplo.test", clave: "clave-de-prueba" };

function dependencias({ confirmar = false } = {}) {
  const cuentas = new Map<string, number>();
  const contador: Contador = {
    async sumar(clave) {
      cuentas.set(clave, (cuentas.get(clave) ?? 0) + 1);
      return cuentas.get(clave)!;
    },
    async olvidar(clave) {
      cuentas.delete(clave);
    },
  };
  const propio = {
    claveEsCorrecta: vi.fn(async (clave: string) => clave === "clave-de-prueba"),
    estaRegistrado: vi.fn(async (correo: string) => correo === "ocupado@ejemplo.test"),
    cambiar: vi.fn(async () => {}),
    pedirConfirmacion: vi.fn(async () => {}),
  };
  return { propio, contador, confirmar };
}

describe("cambiar el propio correo", () => {
  it("sin envío de correo lo cambia de inmediato, normalizado", async () => {
    const deps = dependencias();
    const escrito = { ...entrada, correo: "  Nuevo@Ejemplo.TEST " };

    await expect(cambiarCorreo(quien, escrito, deps)).resolves.toEqual({
      correo: "nuevo@ejemplo.test",
      confirmar: false,
    });
    expect(deps.propio.cambiar).toHaveBeenCalledWith("nuevo@ejemplo.test");
    expect(deps.propio.pedirConfirmacion).not.toHaveBeenCalled();
  });

  it("con envío de correo no lo cambia: pide confirmar la dirección nueva", async () => {
    const deps = dependencias({ confirmar: true });

    await cambiarCorreo(quien, entrada, deps);

    expect(deps.propio.pedirConfirmacion).toHaveBeenCalledWith("nuevo@ejemplo.test");
    expect(deps.propio.cambiar).not.toHaveBeenCalled();
  });

  it.each([
    ["un correo no válido", { correo: "sin-arroba" }, "Correo no válido"],
    ["el mismo correo", { correo: "ACTUAL@ejemplo.test" }, "ya es tu correo"],
    ["una contraseña vacía", { clave: "" }, "contraseña actual"],
    ["una contraseña errónea", { clave: "otra-clave" }, "no es correcta"],
    ["un correo de otra cuenta", { correo: "ocupado@ejemplo.test" }, "ya está registrado"],
  ])("rechaza %s", async (_, cambios, mensaje) => {
    const deps = dependencias();

    await expect(cambiarCorreo(quien, { ...entrada, ...cambios }, deps)).rejects.toThrow(mensaje);
    expect(deps.propio.cambiar).not.toHaveBeenCalled();
  });

  it("no dice si un correo está registrado a quien no sabe la contraseña", async () => {
    const deps = dependencias();
    const ajena = { correo: "ocupado@ejemplo.test", clave: "otra-clave" };

    await expect(cambiarCorreo(quien, ajena, deps)).rejects.toThrow("no es correcta");
    expect(deps.propio.estaRegistrado).not.toHaveBeenCalled();
  });

  it("limita los intentos de adivinar la contraseña", async () => {
    const deps = dependencias();
    const mala = { ...entrada, clave: "otra-clave" };
    for (let i = 0; i < 5; i++) {
      await expect(cambiarCorreo(quien, mala, deps)).rejects.toThrow("no es correcta");
    }

    await expect(cambiarCorreo(quien, entrada, deps)).rejects.toThrow("Demasiados intentos");
    expect(deps.propio.cambiar).not.toHaveBeenCalled();
  });

  it("limita los enlaces enviados a una misma dirección", async () => {
    const deps = dependencias({ confirmar: true });
    for (let i = 0; i < 3; i++) await cambiarCorreo(quien, entrada, deps);

    await expect(cambiarCorreo(quien, entrada, deps)).rejects.toThrow("varios enlaces");
    expect(deps.propio.pedirConfirmacion).toHaveBeenCalledTimes(3);
  });
});
