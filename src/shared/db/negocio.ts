import "server-only";
import { sql } from "drizzle-orm";
import { db } from "./client";

export type Transaccion = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];

/**
 * Transacción que permite leer la membresía del usuario autenticado,
 * antes de saber a qué negocio pertenece.
 */
export function conUsuario<T>(
  usuarioId: string,
  trabajo: (tx: Transaccion) => Promise<T>,
): Promise<T> {
  return db().transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.usuario_id', ${usuarioId}, true)`);
    return trabajo(tx);
  });
}

/**
 * Ejecuta `trabajo` en una transacción limitada a un negocio.
 * Toda consulta a datos de un negocio debe pasar por aquí.
 * `negocioId` debe venir de la sesión del usuario, nunca del formulario.
 */
export function conNegocio<T>(
  negocioId: string,
  trabajo: (tx: Transaccion) => Promise<T>,
): Promise<T> {
  return db().transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.negocio_id', ${negocioId}, true)`);
    return trabajo(tx);
  });
}
