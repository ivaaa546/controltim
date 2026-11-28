import { hashPassword as hashScrypt } from "better-auth/crypto";
import { describe, expect, it } from "vitest";
import { claveCoincide, hashDeClave } from "./hash-de-clave.mjs";

describe("hash de contraseñas", () => {
  it("guarda las nuevas con Argon2id y su costo", async () => {
    const hash = await hashDeClave("clave-nueva");

    expect(hash).toMatch(/^\$argon2id\$v=19\$m=47104,t=1,p=1\$[^$]{22}\$[^$]{43}$/);
    await expect(claveCoincide({ hash, password: "clave-nueva" })).resolves.toBe(true);
    await expect(claveCoincide({ hash, password: "clave-nuevo" })).resolves.toBe(false);
  });

  it("usa una sal distinta cada vez", async () => {
    expect(await hashDeClave("clave-nueva")).not.toBe(await hashDeClave("clave-nueva"));
  });

  it("sigue aceptando las guardadas con scrypt", async () => {
    const hash = await hashScrypt("clave-anterior");

    await expect(claveCoincide({ hash, password: "clave-anterior" })).resolves.toBe(true);
    await expect(claveCoincide({ hash, password: "otra-clave" })).resolves.toBe(false);
  });

  it("comprueba con el costo guardado, aunque el actual sea otro", async () => {
    // Generado con `crypto.argon2`: m=19456, t=2, p=1, sal "sal-de-prueba-16".
    const hash =
      "$argon2id$v=19$m=19456,t=2,p=1$c2FsLWRlLXBydWViYS0xNg$ndD6JcDu+N9wUair5QKvptqLrVoOw2fu22TaIRDuBp4";

    await expect(claveCoincide({ hash, password: "clave-anterior" })).resolves.toBe(true);
  });

  it("reconoce la misma clave compuesta de otra forma", async () => {
    const hash = await hashDeClave("contrase\u00f1a");

    await expect(claveCoincide({ hash, password: "contrasen\u0303a" })).resolves.toBe(true);
  });

  it.each([
    ["Argon2id incompleto", "$argon2id$v=19$m=47104,t=1,p=1$c2Fs"],
    ["de otro formato", "texto-cualquiera"],
  ])("rechaza con un error un hash %s", async (_, hash) => {
    await expect(claveCoincide({ hash, password: "clave-nueva" })).rejects.toThrow();
  });
});
