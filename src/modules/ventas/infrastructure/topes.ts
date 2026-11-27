import "server-only";
import { eq } from "drizzle-orm";
import { conNegocio, type Transaccion } from "../../../shared/db/negocio";
import { aCentavos, deCentavos } from "../../../shared/decimal";
import { negocios } from "../../negocios/infrastructure/schema";
import type { Topes } from "../application/tope";

/** Máximo de los vendedores dentro de una transacción, en centésimas de porcentaje. */
export async function leerTope(tx: Transaccion, negocioId: string) {
  const [{ tope }] = await tx
    .select({ tope: negocios.descuentoMaximo })
    .from(negocios)
    .where(eq(negocios.id, negocioId));
  return aCentavos(tope);
}

export const obtenerTope = (negocioId: string) =>
  conNegocio(negocioId, (tx) => leerTope(tx, negocioId));

/** `negocioId` sale de la sesión. */
export const topes = (negocioId: string): Topes => ({
  async guardar(tope) {
    await conNegocio(negocioId, (tx) =>
      tx
        .update(negocios)
        .set({ descuentoMaximo: deCentavos(tope) })
        .where(eq(negocios.id, negocioId)),
    );
  },
});
