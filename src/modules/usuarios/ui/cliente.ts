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
  if (error.status === 429) return "Demasiados intentos. Espera un momento.";
  if (error.status === 401) return "Correo o contraseña incorrectos";
  return "No se pudo ingresar. Inténtalo de nuevo.";
}
