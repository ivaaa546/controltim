import "server-only";
import { eq, lt, sql } from "drizzle-orm";
import { db } from "../../../shared/db/client";
import type { Contador } from "../domain/intentos";
import { intentos } from "./schema";

/** En la base de datos: el límite sobrevive a reinicios y vale para varios servidores. */
export const contador: Contador = {
  async sumar(clave, minutos) {
    // Se limpian las ventanas viejas para que la tabla no crezca sin fin.
    await db()
      .delete(intentos)
      .where(lt(intentos.desde, sql`now() - interval '1 day'`));

    const vencida = sql`${intentos.desde} <= now() - make_interval(mins => ${minutos})`;
    // Una sola instrucción: intentos simultáneos no se pierden.
    const [{ cantidad }] = await db()
      .insert(intentos)
      .values({ clave, cantidad: 1 })
      .onConflictDoUpdate({
        target: intentos.clave,
        set: {
          cantidad: sql`case when ${vencida} then 1 else ${intentos.cantidad} + 1 end`,
          desde: sql`case when ${vencida} then now() else ${intentos.desde} end`,
        },
      })
      .returning({ cantidad: intentos.cantidad });
    return cantidad;
  },

  async olvidar(clave) {
    await db().delete(intentos).where(eq(intentos.clave, clave));
  },
};
