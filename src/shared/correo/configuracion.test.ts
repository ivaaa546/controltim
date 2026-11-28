import { describe, expect, it } from "vitest";
import { leerCorreo } from "./configuracion";

const completo = {
  SMTP_HOST: "smtp.ejemplo.com",
  CORREO_REMITENTE: "Tienda <avisos@ejemplo.com>",
  BETTER_AUTH_URL: "https://tienda.ejemplo.com",
};

describe("configuración del correo", () => {
  it.each(["SMTP_HOST", "CORREO_REMITENTE", "BETTER_AUTH_URL"])("sin %s no hay correo", (falta) => {
    expect(leerCorreo({ ...completo, [falta]: " " })).toBeNull();
  });

  it("exige cifrado con un servidor externo", () => {
    expect(leerCorreo(completo)?.servidor).toMatchObject({
      port: 587,
      secure: false,
      requireTLS: true,
      auth: undefined,
    });
  });

  it("usa cifrado desde el inicio en el puerto 465", () => {
    const correo = leerCorreo({
      ...completo,
      SMTP_PUERTO: "465",
      SMTP_USUARIO: "yo",
      SMTP_CLAVE: "secreta",
    });
    expect(correo?.servidor).toMatchObject({
      secure: true,
      auth: { user: "yo", pass: "secreta" },
    });
  });

  it("permite un servidor de pruebas en este equipo", () => {
    expect(leerCorreo({ ...completo, SMTP_HOST: "127.0.0.1" })?.servidor.requireTLS).toBe(false);
  });
});
