"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "../../usuarios/infrastructure/sesion";
import { nombreDeNegocio } from "../application/nombre";
import { cambiarNombre } from "../infrastructure/repositorio";

export type ResultadoDeNombre = { error?: string; correcto?: boolean; valor?: string };

export async function accionCambiarNombre(
  _: ResultadoDeNombre,
  formulario: FormData,
): Promise<ResultadoDeNombre> {
  const { negocioId } = await exigirAdmin();
  const valor = String(formulario.get("negocio") ?? "");
  const nombre = nombreDeNegocio.safeParse(valor);
  if (!nombre.success) return { error: nombre.error.issues[0].message, valor };

  try {
    await cambiarNombre(negocioId, nombre.data);
  } catch (error) {
    console.error(error);
    return { error: "No se pudo guardar. Inténtalo de nuevo.", valor };
  }
  // El nombre está en el menú y en los comprobantes.
  revalidatePath("/", "layout");
  return { correcto: true };
}
