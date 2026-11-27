"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirAdmin, exigirMiembro } from "../../usuarios/infrastructure/sesion";
import { actualizarCliente, crearCliente } from "../application/clientes";
import { ReglaDeCliente } from "../domain/cliente";
import { repositorioDeClientes } from "../infrastructure/repositorio";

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
    if (error instanceof ReglaDeCliente) return { error: error.message, valores };
    console.error(error);
    return { error: "No se pudo guardar. Inténtalo de nuevo.", valores };
  }
  // El nombre del cliente también se muestra en las ventas y en las cuentas por cobrar.
  for (const ruta of ["/clientes", "/ventas", "/cobros"]) revalidatePath(ruta, "layout");
  return { exito };
}

// El negocio sale de la sesión. Cualquier usuario crea clientes; solo el administrador los edita.

export async function accionCrearCliente(_: Resultado, formulario: FormData) {
  const { negocioId } = await exigirMiembro();
  return ejecutar(formulario, "Cliente creado", async (datos) => {
    await crearCliente(datos, repositorioDeClientes(negocioId));
  });
}

export async function accionActualizarCliente(
  clienteId: string,
  _: Resultado,
  formulario: FormData,
) {
  const { negocioId } = await exigirAdmin();
  return ejecutar(formulario, "Cambios guardados", async (datos) => {
    await actualizarCliente(clienteId, datos, repositorioDeClientes(negocioId));
  });
}
