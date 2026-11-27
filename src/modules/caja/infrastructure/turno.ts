import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { Transaccion } from "../../../shared/db/negocio";
import { aCentavos } from "../../../shared/decimal";
import { anulacionesDePago, pagos } from "../../ventas/infrastructure/schema";
import type { Arqueo } from "../domain/caja";
import { movimientosDeCaja, turnosDeCaja } from "./schema";

/**
 * Bloquea el turno abierto hasta terminar la transacción. Todo lo que mueve
 * efectivo pasa por aquí, así nada se cruza con el cierre. `null` si está cerrada.
 * Orden de bloqueos: venta, caja y productos.
 */
export async function bloquearTurnoAbierto(tx: Transaccion, negocioId: string) {
  const [turno] = await tx
    .select({ id: turnosDeCaja.id, fondoInicial: turnosDeCaja.fondoInicial })
    .from(turnosDeCaja)
    .where(and(eq(turnosDeCaja.negocioId, negocioId), isNull(turnosDeCaja.cerradoEn)))
    .for("update");
  return turno ?? null;
}

/** Suma lo que pasó con el efectivo en un turno. */
export async function arquearTurno(
  tx: Transaccion,
  negocioId: string,
  turno: { id: string; fondoInicial: string },
): Promise<Arqueo> {
  const suma = sql<string>`coalesce(sum(${pagos.monto}), 0.00)`;

  const [{ cobrado }] = await tx
    .select({ cobrado: suma })
    .from(pagos)
    .where(and(eq(pagos.negocioId, negocioId), eq(pagos.turnoId, turno.id)));

  const [{ devuelto }] = await tx
    .select({ devuelto: suma })
    .from(anulacionesDePago)
    .innerJoin(
      pagos,
      and(eq(pagos.negocioId, negocioId), eq(pagos.id, anulacionesDePago.pagoId)),
    )
    .where(
      and(eq(anulacionesDePago.negocioId, negocioId), eq(anulacionesDePago.turnoId, turno.id)),
    );

  const deTipo = (tipo: "entrada" | "salida") =>
    sql<string>`coalesce(sum(${movimientosDeCaja.monto}) filter (where ${movimientosDeCaja.tipo} = ${tipo}), 0.00)`;
  const [movido] = await tx
    .select({ entradas: deTipo("entrada"), salidas: deTipo("salida") })
    .from(movimientosDeCaja)
    .where(
      and(eq(movimientosDeCaja.negocioId, negocioId), eq(movimientosDeCaja.turnoId, turno.id)),
    );

  return {
    fondo: aCentavos(turno.fondoInicial),
    cobrado: aCentavos(cobrado),
    devuelto: aCentavos(devuelto),
    entradas: aCentavos(movido.entradas),
    salidas: aCentavos(movido.salidas),
  };
}
