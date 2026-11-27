import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { conNegocio } from "../../../shared/db/negocio";
import { aCentavos, deCentavos } from "../../../shared/decimal";
import type { UnidadDeCobro } from "../application/puertos";
import { pagos, ventas } from "./schema";

/** `negocioId` y `miembroId` salen de la sesión. */
export function unidadDeCobro(negocioId: string, miembroId: string): UnidadDeCobro {
  return (trabajo) =>
    conNegocio(negocioId, (tx) =>
      trabajo({
        async bloquearVenta(ventaId) {
          const [venta] = await tx
            .select({ miembroId: ventas.miembroId, estado: ventas.estado, total: ventas.total })
            .from(ventas)
            .where(and(eq(ventas.negocioId, negocioId), eq(ventas.id, ventaId)))
            .for("update");
          if (!venta) return null;

          // Se suma después de bloquear, para ver los abonos ya confirmados.
          const [{ pagado }] = await tx
            .select({ pagado: sql<string>`coalesce(sum(${pagos.monto}), 0.00)` })
            .from(pagos)
            .where(and(eq(pagos.negocioId, negocioId), eq(pagos.ventaId, ventaId)));

          return { ...venta, total: aCentavos(venta.total), pagado: aCentavos(pagado) };
        },

        async buscarAbonoPorClave(clave) {
          const [fila] = await tx
            .select({ ventaId: pagos.ventaId, metodo: pagos.metodo, monto: pagos.monto })
            .from(pagos)
            .where(and(eq(pagos.negocioId, negocioId), eq(pagos.claveIdempotencia, clave)));
          return fila ? { ...fila, monto: aCentavos(fila.monto) } : null;
        },

        async guardarAbono({ monto, ...abono }) {
          await tx
            .insert(pagos)
            .values({ ...abono, negocioId, miembroId, monto: deCentavos(monto) });
        },
      }),
    );
}
