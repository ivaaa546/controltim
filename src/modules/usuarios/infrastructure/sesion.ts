import "server-only";
import { eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { conUsuario } from "../../../shared/db/negocio";
import { negocios } from "../../negocios/infrastructure/schema";
import { auth } from "./auth";
import { miembros } from "./schema";

function buscarMembresia(usuarioId: string) {
  return conUsuario(usuarioId, async (tx) => {
    const [miembro] = await tx.select().from(miembros).where(eq(miembros.usuarioId, usuarioId));
    if (!miembro) return null;

    await tx.execute(sql`select set_config('app.negocio_id', ${miembro.negocioId}, true)`);
    const [negocio] = await tx
      .select({ nombre: negocios.nombre })
      .from(negocios)
      .where(eq(negocios.id, miembro.negocioId));

    return {
      miembroId: miembro.id,
      negocioId: miembro.negocioId,
      negocio: negocio.nombre,
      rol: miembro.rol,
      activo: miembro.activo,
    };
  });
}

/**
 * Único punto para saber quién está usando la aplicación. Cada página y cada
 * acción del servidor debe llamarlo: el menú oculto no protege nada.
 */
export const exigirMiembro = cache(async () => {
  // `headers` va primero: al compilar detiene el prerenderizado antes de exigir variables.
  const cabeceras = await headers();
  const datos = await auth().api.getSession({ headers: cabeceras });
  if (!datos) redirect("/ingresar");

  const membresia = await buscarMembresia(datos.user.id);
  if (!membresia?.activo) redirect("/sin-acceso");

  const { id: usuarioId, name: nombre, email: correo } = datos.user;
  return { ...membresia, usuarioId, nombre, correo };
});

export async function exigirAdmin() {
  const miembro = await exigirMiembro();
  if (miembro.rol !== "admin") redirect("/");
  return miembro;
}
