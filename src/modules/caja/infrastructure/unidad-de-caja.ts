import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { conNegocio } from "../../../shared/db/negocio";
import { aCentavos, deCentavos } from "../../../shared/decimal";
import type { UnidadDeCaja } from "../application/puertos";
import { efectivoEsperado } from "../domain/caja";
import { movimientosDeCaja, turnosDeCaja } from "./schema";
import { arquearTurno } from "./turno";

/** `negocioId` y `miembroId` salen de la sesión. */
export function unidadDeCaja(negocioId: string, miembroId: string): UnidadDeCaja {
  return (trabajo) =>
    conNegocio(negocioId, (tx) =>
      trabajo({
        async abrirTurno({ fondo, claveIdempotencia }) {
          // La base solo admite un turno abierto: dos aperturas a la vez no se duplican.
          const abiertos = await tx
            .insert(turnosDeCaja)
            .values({
              negocioId,
              abiertoPor: miembroId,
              fondoInicial: deCentavos(fondo),
              claveIdempotencia,
            })
            .onConflictDoNothing()
            .returning({ id: turnosDeCaja.id });
          return abiertos.length > 0;
        },

        async buscarAperturaPorClave(clave) {
          const [fila] = await tx
            .select({ fondo: turnosDeCaja.fondoInicial })
            .from(turnosDeCaja)
            .where(
              and(eq(turnosDeCaja.negocioId, negocioId), eq(turnosDeCaja.claveIdempotencia, clave)),
            );
          return fila ? { fondo: aCentavos(fila.fondo) } : null;
        },

        async bloquearTurno(turnoId) {
          const [turno] = await tx
            .select()
            .from(turnosDeCaja)
            .where(and(eq(turnosDeCaja.negocioId, negocioId), eq(turnosDeCaja.id, turnoId)))
            .for("update");
          if (!turno) return null;

          // Se suma después de bloquear, para ver los cobros ya confirmados.
          const arqueo = await arquearTurno(tx, negocioId, turno);
          return {
            cerrado: turno.cerradoEn !== null,
            contado: turno.efectivoContado === null ? null : aCentavos(turno.efectivoContado),
            efectivo: efectivoEsperado(arqueo),
          };
        },

        async buscarMovimientoPorClave(clave) {
          const [fila] = await tx
            .select({
              turnoId: movimientosDeCaja.turnoId,
              tipo: movimientosDeCaja.tipo,
              monto: movimientosDeCaja.monto,
              motivo: movimientosDeCaja.motivo,
            })
            .from(movimientosDeCaja)
            .where(
              and(
                eq(movimientosDeCaja.negocioId, negocioId),
                eq(movimientosDeCaja.claveIdempotencia, clave),
              ),
            );
          return fila ? { ...fila, monto: aCentavos(fila.monto) } : null;
        },

        async guardarMovimiento({ monto, ...movimiento }) {
          await tx
            .insert(movimientosDeCaja)
            .values({ ...movimiento, negocioId, miembroId, monto: deCentavos(monto) });
        },

        async cerrarTurno(turnoId, { contado, esperado, nota }) {
          await tx
            .update(turnosDeCaja)
            .set({
              cerradoPor: miembroId,
              cerradoEn: sql`now()`,
              efectivoContado: deCentavos(contado),
              efectivoEsperado: deCentavos(esperado),
              notaCierre: nota,
            })
            .where(and(eq(turnosDeCaja.negocioId, negocioId), eq(turnosDeCaja.id, turnoId)));
        },
      }),
    );
}
