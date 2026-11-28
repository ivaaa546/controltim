import { z } from "zod";
import { LARGO_MAXIMO } from "../domain/clave";
import { ReglaDeUsuario } from "../domain/errores";
import { permitirIntento, type Contador } from "../domain/intentos";
import { correo } from "./altas";

const cambio = z.object({
  correo,
  clave: z
    .string()
    .min(1, "Escribe tu contraseña actual")
    .max(LARGO_MAXIMO, "La contraseña es demasiado larga"),
});

/** El correo de quien tiene la sesión abierta. */
export type CorreoPropio = {
  claveEsCorrecta(clave: string): Promise<boolean>;
  estaRegistrado(correo: string): Promise<boolean>;
  /** Lo cambia de inmediato. */
  cambiar(correo: string): Promise<void>;
  /** Envía al correo nuevo un enlace; el cambio ocurre al abrirlo. */
  pedirConfirmacion(correo: string): Promise<void>;
};

type Dependencias = {
  propio: CorreoPropio;
  contador: Contador;
  /** `true` si se puede enviar correo, y por tanto comprobar la dirección nueva. */
  confirmar: boolean;
};

/**
 * Cambia el correo con que se ingresa. Pide la contraseña: una sesión olvidada
 * abierta no basta para quedarse con la cuenta. `quien` sale de la sesión.
 */
export async function cambiarCorreo(
  quien: { usuarioId: string; correo: string },
  entrada: unknown,
  { propio, contador, confirmar }: Dependencias,
) {
  const datos = cambio.parse(entrada);
  if (datos.correo === quien.correo.toLowerCase()) {
    throw new ReglaDeUsuario("Ese ya es tu correo");
  }
  // Comparte el límite con el cambio de contraseña: los dos comprueban la actual.
  if (!(await permitirIntento(contador, "cambio", quien.usuarioId))) {
    throw new ReglaDeUsuario("Demasiados intentos. Espera unos minutos.");
  }
  if (!(await propio.claveEsCorrecta(datos.clave))) {
    throw new ReglaDeUsuario("La contraseña actual no es correcta");
  }
  if (await propio.estaRegistrado(datos.correo)) {
    throw new ReglaDeUsuario("Ese correo ya está registrado");
  }

  if (!confirmar) {
    await propio.cambiar(datos.correo);
  } else {
    if (!(await permitirIntento(contador, "correo", datos.correo))) {
      throw new ReglaDeUsuario("Se enviaron varios enlaces a ese correo. Espera un rato.");
    }
    await propio.pedirConfirmacion(datos.correo);
  }
  return { correo: datos.correo, confirmar };
}
