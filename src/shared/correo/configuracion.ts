/**
 * Ajustes del correo saliente. Sin `SMTP_HOST`, `CORREO_REMITENTE` y
 * `BETTER_AUTH_URL` la aplicación funciona sin enviar correos.
 */
export function leerCorreo(entorno: Record<string, string | undefined>) {
  const host = entorno.SMTP_HOST?.trim();
  const remitente = entorno.CORREO_REMITENTE?.trim();
  // Los enlaces deben salir de la dirección configurada, no de la que pida un visitante.
  if (!host || !remitente || !entorno.BETTER_AUTH_URL?.trim()) return null;

  const puerto = Number(entorno.SMTP_PUERTO?.trim() || 587);
  const usuario = entorno.SMTP_USUARIO?.trim();
  const enEsteEquipo = ["localhost", "127.0.0.1", "::1"].includes(host);

  return {
    remitente,
    servidor: {
      host,
      port: puerto,
      // El puerto 465 cifra desde el inicio; los demás deben pasar a cifrado antes de la clave.
      secure: puerto === 465,
      requireTLS: puerto !== 465 && !enEsteEquipo,
      auth: usuario ? { user: usuario, pass: entorno.SMTP_CLAVE ?? "" } : undefined,
      connectionTimeout: 10_000,
    },
  };
}
