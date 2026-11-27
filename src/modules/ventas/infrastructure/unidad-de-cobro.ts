import "server-only";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { conNegocio } from "../../../shared/db/negocio";
import { aCentavos, deCentavos } from "../../../shared/decimal";
import { bloquearTurnoAbierto } from "../../caja/infrastructure/turno";
import type { UnidadDeCobro } from "../application/puertos";
import { sumarVigentes } from "../domain/cuenta";
import { bloquearVentaConCobros, suAnulacion } from "./cobros";
import { anulacionesDePago, pagos } from "./schema";

/** `negocioId` y `miembroId` salen de la sesión. */
export function unidadDeCobro(negocioId: string, miembroId: string): UnidadDeCobro {
  return (trabajo) =>
    conNegocio(negocioId, (tx) =>
      trabajo({
        async bloquearVenta(ventaId) {
          const venta = await bloquearVentaConCobros(tx, negocioId, ventaId);
          return venta && { ...venta, pagado: sumarVigentes(venta.cobros) };
        },

        async buscarAbonoPorClave(clave) {
          const [fila] = await tx
            .select({
              ventaId: pagos.ventaId,
              metodo: pagos.metodo,
              monto: pagos.monto,
              anulado: sql<boolean>`${isNotNull(anulacionesDePago.id)}`,
            })
            .from(pagos)
            .leftJoin(anulacionesDePago, suAnulacion)
            .where(and(eq(pagos.negocioId, negocioId), eq(pagos.claveIdempotencia, clave)));
          return fila ? { ...fila, monto: aCentavos(fila.monto) } : null;
        },

        async bloquearCaja() {
          return (await bloquearTurnoAbierto(tx, negocioId))?.id ?? null;
        },

        async guardarAbono({ monto, ...abono }) {
          await tx
            .insert(pagos)
            .values({ ...abono, negocioId, miembroId, monto: deCentavos(monto) });
        },
      }),
    );
}
