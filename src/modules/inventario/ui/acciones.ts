"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirAdmin } from "../../usuarios/infrastructure/sesion";
import { datosDeProducto, productoNuevo } from "../application/productos";
import { registrarMovimiento } from "../application/registrar-movimiento";
import { ReglaDeInventario } from "../domain/movimiento";
import { actualizarProducto, crearProducto, unidadDeInventario } from "../infrastructure/repositorio";

export type Resultado = {
  error?: string;
  exito?: string;
  /** Lo escrito, para no borrar el formulario tras un error. */
  valores?: Record<string, string>;
};

async function ejecutar(
  formulario: FormData,
  exito: string,
  trabajo: (datos: Record<string, FormDataEntryValue>) => Promise<void>,
): Promise<Resultado> {
  const datos = Object.fromEntries(formulario);
  try {
    await trabajo(datos);
  } catch (error) {
    const valores = Object.fromEntries(
      Object.entries(datos).map(([campo, valor]) => [campo, String(valor)]),
    );
    if (error instanceof z.ZodError) return { error: error.issues[0].message, valores };
    if (error instanceof ReglaDeInventario) return { error: error.message, valores };
    console.error(error);
    return { error: "No se pudo guardar. Inténtalo de nuevo.", valores };
  }
  revalidatePath("/productos", "layout");
  return { exito };
}

// Cada acción exige administrador y toma el negocio de la sesión.

export async function accionCrearProducto(_: Resultado, formulario: FormData) {
  const { negocioId } = await exigirAdmin();
  return ejecutar(formulario, "Producto creado", async (datos) => {
    await crearProducto(negocioId, productoNuevo.parse(datos));
  });
}

export async function accionActualizarProducto(
  productoId: string,
  _: Resultado,
  formulario: FormData,
) {
  const { negocioId } = await exigirAdmin();
  return ejecutar(formulario, "Cambios guardados", async (datos) => {
    await actualizarProducto(negocioId, z.uuid().parse(productoId), {
      ...datosDeProducto.parse(datos),
      activo: datos.activo === "on",
    });
  });
}

export async function accionRegistrarMovimiento(
  productoId: string,
  _: Resultado,
  formulario: FormData,
) {
  const { negocioId } = await exigirAdmin();
  return ejecutar(formulario, "Existencias actualizadas", async (datos) => {
    await registrarMovimiento({ ...datos, productoId }, unidadDeInventario(negocioId));
  });
}
