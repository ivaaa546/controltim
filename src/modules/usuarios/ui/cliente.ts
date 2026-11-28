import { createAuthClient } from "better-auth/react";

// Ingresar y salir pasan por /api/auth, donde Better Auth limita los intentos en producción.
export const clienteAuth = createAuthClient();

export async function ingresar(correo: string, clave: string): Promise<string | null> {
  const { error } = await clienteAuth.signIn.email({ email: correo, password: clave });
  if (!error) {
    // Carga completa: descarta cualquier pantalla guardada de otra sesión.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
    return null;
  }
  if (error.status === 429) return "Demasiados intentos. Espera unos minutos.";
  if (error.status === 401) return "Correo o contraseña incorrectos";
  if (error.code === "EMAIL_NOT_VERIFIED") {
    return "Falta confirmar tu correo. Te enviamos un enlace nuevo.";
  }
  return "No se pudo ingresar. Inténtalo de nuevo.";
}

/** Cambia la contraseña propia y cierra las demás sesiones. `null` si se cambió. */
export async function cambiarClave(actual: string, nueva: string): Promise<string | null> {
  try {
    const { error } = await clienteAuth.changePassword({
      currentPassword: actual,
      newPassword: nueva,
      revokeOtherSessions: true,
    });
    if (!error) return null;
    if (error.status === 429) return "Demasiados intentos. Espera unos minutos.";
    if (error.status === 401) return "Tu sesión terminó. Vuelve a ingresar.";
    if (error.code === "INVALID_PASSWORD") return "La contraseña actual no es correcta";
  } catch {
    return "Se perdió la conexión. Comprueba con cuál contraseña puedes ingresar.";
  }
  return "No se pudo cambiar la contraseña. Inténtalo de nuevo.";
}

/** Pide el enlace para cambiar la contraseña. No dice si la cuenta existe. */
export async function pedirRecuperacion(correo: string): Promise<string | null> {
  try {
    const { error } = await clienteAuth.requestPasswordReset({
      email: correo,
      redirectTo: "/restablecer",
    });
    if (!error) return null;
    if (error.status === 429) return "Pediste varios enlaces. Espera un rato.";
  } catch {
    return "Se perdió la conexión. Inténtalo de nuevo.";
  }
  return "No se pudo enviar. Inténtalo de nuevo.";
}

/** Cambia la contraseña con el enlace recibido y cierra todas las sesiones. */
export async function elegirClave(token: string, nueva: string): Promise<string | null> {
  try {
    const { error } = await clienteAuth.resetPassword({ newPassword: nueva, token });
    if (!error) return null;
    if (error.code === "INVALID_TOKEN") return "El enlace venció o ya se usó. Pide otro.";
    if (error.status === 429) return "Demasiados intentos. Espera unos minutos.";
  } catch {
    return "Se perdió la conexión. Intenta ingresar con la contraseña nueva.";
  }
  return "No se pudo cambiar la contraseña. Inténtalo de nuevo.";
}
