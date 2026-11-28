import "server-only";
import { correoActivado } from "../../../shared/correo/enviar";
import type { Registro } from "../application/altas";
import { permitirIntento } from "../domain/intentos";
import { contador } from "./intentos";

/** `REGISTRO_ABIERTO="no"` cierra el registro. Se lee en cada petición. */
export const registroAbierto = () =>
  process.env.REGISTRO_ABIERTO?.trim().toLowerCase() !== "no";

export const registro: Registro = {
  abierto: registroAbierto,
  permitir: () => permitirIntento(contador, "registro"),
  pideConfirmacion: correoActivado,
};
