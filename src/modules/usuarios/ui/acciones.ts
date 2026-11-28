"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { crearVendedor, registrarNegocio } from "../application/altas";
import { restablecerClave } from "../application/claves";
import { ReglaDeUsuario } from "../domain/errores";
import { registro } from "../infrastructure/registro";
import {
  cambiarEstadoDeVendedor,
  claves,
  cuentas,
  membresias,
} from "../infrastructure/repositorio";
import { exigirAdmin } from "../infrastructure/sesion";

export type Resultado = {
  error?: string;
  correcto?: boolean;
  /** Al registrarse: falta abrir el enlace enviado a este correo. */
  confirmar?: string;
  /** Se devuelven para no borrar el formulario tras un error. Nunca la contraseña. */
  valores?: Record<string, string>;
};

function fallo(error: unknown, formulario: FormData): Resultado {
  const valores: Record<string, string> = {};
  for (const campo of ["negocio", "nombre", "correo"]) {
    valores[campo] = String(formulario.get(campo) ?? "");
  }

  if (error instanceof z.ZodError) return { error: error.issues[0].message, valores };
  if (error instanceof ReglaDeUsuario) return { error: error.message, valores };

  console.error(error);
  return { error: "No se pudo completar. Inténtalo de nuevo.", valores };
}

export async function accionRegistrar(_: Resultado, formulario: FormData): Promise<Resultado> {
  try {
    const datos = Object.fromEntries(formulario);
    const { confirmar } = await registrarNegocio(datos, { cuentas, membresias, registro });
    return { correcto: true, confirmar: confirmar ? String(datos.correo).trim() : undefined };
  } catch (error) {
    return fallo(error, formulario);
  }
}

export async function accionCrearVendedor(
  _: Resultado,
  formulario: FormData,
): Promise<Resultado> {
  const { negocioId } = await exigirAdmin();
  try {
    await crearVendedor(negocioId, Object.fromEntries(formulario), { cuentas, membresias });
  } catch (error) {
    return fallo(error, formulario);
  }
  revalidatePath("/usuarios");
  return { correcto: true };
}

export async function accionRestablecerClave(
  miembroId: string,
  _: Resultado,
  formulario: FormData,
): Promise<Resultado> {
  const { negocioId } = await exigirAdmin();
  try {
    await restablecerClave(negocioId, { miembroId, clave: formulario.get("clave") }, claves);
  } catch (error) {
    return fallo(error, formulario);
  }
  return { correcto: true };
}

export async function accionCambiarEstado(miembroId: string, activo: boolean) {
  const { negocioId } = await exigirAdmin();
  await cambiarEstadoDeVendedor(
    negocioId,
    z.uuid().parse(miembroId),
    z.boolean().parse(activo),
  );
  revalidatePath("/usuarios");
}
