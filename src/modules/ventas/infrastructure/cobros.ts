import "server-only";
import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import type { Transaccion } from "../../../shared/db/negocio";
import { aCentavos } from "../../../shared/decimal";
import { anulacionesDePago, pagos, ventas } from "./schema";

/** Para unir cada pago con su anulación, si la tiene. */
export const suAnulacion = and(
  eq(anulacionesDePago.negocioId, pagos.negocioId),
  eq(anulacionesDePago.pagoId, pagos.id),
);

/** Suma de los pagos vigentes. Requiere unir `anulacionesDePago` con `suAnulacion`. */
export const sumaVigente = sql<string>`coalesce(sum(${pagos.monto}) filter (where ${anulacionesDePago.id} is null), 0.00)`;

/**
 * Bloquea la venta hasta terminar la transacción y devuelve sus cobros. Abonar
 * y anular pasan por aquí, así no se cruzan. `null` si no existe en el negocio.
 */
export async function bloquearVentaConCobros(tx: Transaccion, negocioId: string, ventaId: string) {
  const [venta] = await tx
    .select({
      numero: ventas.numero,
      miembroId: ventas.miembroId,
      estado: ventas.estado,
      total: ventas.total,
    })
    .from(ventas)
    .where(and(eq(ventas.negocioId, negocioId), eq(ventas.id, ventaId)))
    .for("update");
  if (!venta) return null;

  // Se leen después de bloquear, para ver los abonos y anulaciones ya confirmados.
  const cobros = await tx
    .select({
      id: pagos.id,
      monto: pagos.monto,
      metodo: pagos.metodo,
      turnoId: pagos.turnoId,
      // Solo los abonos llevan clave de idempotencia.
      esAbono: sql<boolean>`${isNotNull(pagos.claveIdempotencia)}`,
      anulado: sql<boolean>`${isNotNull(anulacionesDePago.id)}`,
    })
    .from(pagos)
    .leftJoin(anulacionesDePago, suAnulacion)
    .where(and(eq(pagos.negocioId, negocioId), eq(pagos.ventaId, ventaId)))
    .orderBy(asc(pagos.id));

  return {
    ...venta,
    total: aCentavos(venta.total),
    cobros: cobros.map((cobro) => ({ ...cobro, monto: aCentavos(cobro.monto) })),
  };
}
