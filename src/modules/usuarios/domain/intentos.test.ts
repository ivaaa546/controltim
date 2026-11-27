import { describe, expect, it } from "vitest";
import { claveDeIntentos, permitirIntento, reglas, type Contador } from "./intentos";

function enMemoria(): Contador {
  const cuentas = new Map<string, number>();
  return {
    sumar: async (clave) => {
      const cuenta = (cuentas.get(clave) ?? 0) + 1;
      cuentas.set(clave, cuenta);
      return cuenta;
    },
    olvidar: async (clave) => void cuentas.delete(clave),
  };
}

describe("límite de intentos", () => {
  it("permite hasta el máximo y rechaza el siguiente", async () => {
    const contador = enMemoria();
    for (let i = 0; i < reglas.ingreso.maximo; i++) {
      await expect(permitirIntento(contador, "ingreso", "ana@a.test")).resolves.toBe(true);
    }
    await expect(permitirIntento(contador, "ingreso", "ana@a.test")).resolves.toBe(false);
    await expect(permitirIntento(contador, "ingreso", "luis@a.test")).resolves.toBe(true);
  });

  it("no distingue mayúsculas ni espacios en el correo", () => {
    expect(claveDeIntentos("ingreso", " Ana@A.test ")).toBe(claveDeIntentos("ingreso", "ana@a.test"));
  });

  it("vuelve a permitir al olvidar los intentos", async () => {
    const contador = enMemoria();
    for (let i = 0; i <= reglas.cambio.maximo; i++) await permitirIntento(contador, "cambio", "u1");
    await contador.olvidar(claveDeIntentos("cambio", "u1"));
    await expect(permitirIntento(contador, "cambio", "u1")).resolves.toBe(true);
  });
});
