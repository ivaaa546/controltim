import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { conNegocio } from "../../../shared/db/negocio";
import { efectivoEsperado } from "../../caja/domain/caja";
import { arquearTurno, bloquearTurnoAbierto } from "../../caja/infrastructure/turno";
import { movimientosInventario, productos } from "../../inventario/infrastructure/schema";
import type { UnidadDeAnulacion } from "../application/puertos";
import { bloquearVentaConCobros } from "./cobros";
import { anulacionesDePago, ventaItems, ventas } from "./schema";

/** `negocioId` y `miembroId` salen de la sesión. */
export function unidadDeAnulacion(negocioId: string, miembroId: string): UnidadDeAnulacion {
  return (trabajo) =>
    conNegocio(negocioId, (tx) =>
      trabajo({
        bloquearVenta: (ventaId) => bloquearVentaConCobros(tx, negocioId, ventaId),

        async marcarAnulada(ventaId, motivo) {
          await tx
            .update(ventas)
            .set({
              estado: "anulada",
              anuladaEn: sql`now()`,
              anuladaPor: miembroId,
              motivoAnulacion: motivo,
            })
            .where(and(eq(ventas.negocioId, negocioId), eq(ventas.id, ventaId)));
        },

        async bloquearCaja() {
          const turno = await bloquearTurnoAbierto(tx, negocioId);
          if (!turno) return null;
          // Se suma después de bloquear, para ver los cobros ya confirmados.
          const efectivo = efectivoEsperado(await arquearTurno(tx, negocioId, turno));
          return { id: turno.id, efectivo };
        },

        async anularCobros(cobros, datos) {
          if (cobros.length === 0) return;
          await tx.insert(anulacionesDePago).values(
            cobros.map(({ id: pagoId, turnoId }) => ({
              ...datos,
              negocioId,
              miembroId,
              pagoId,
              turnoId,
            })),
          );
        },

        async devolverExistencias(ventaId, nota) {
          const items = await tx
            .select({ productoId: ventaItems.productoId, cantidad: ventaItems.cantidad })
            .from(ventaItems)
            .where(and(eq(ventaItems.negocioId, negocioId), eq(ventaItems.ventaId, ventaId)));

          // El mismo bloqueo y orden que la venta y el conteo físico: no se pisan.
          await tx
            .select({ id: productos.id })
            .from(productos)
            .where(
              and(
                eq(productos.negocioId, negocioId),
                inArray(
                  productos.id,
                  items.map((item) => item.productoId),
                ),
              ),
            )
            .orderBy(asc(productos.id))
            .for("update");

          await tx.insert(movimientosInventario).values(
            items.map((item) => ({
              ...item,
              negocioId,
              ventaId,
              tipo: "anulacion" as const,
              nota,
            })),
          );
        },
      }),
    );
}
