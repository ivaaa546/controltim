import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { conNegocio } from "../../../shared/db/negocio";
import {
  aCentavos,
  aMilesimas,
  deCentavos,
  deMilesimas,
} from "../../../shared/decimal";
import { bloquearTurnoAbierto } from "../../caja/infrastructure/turno";
import { clientes } from "../../clientes/infrastructure/schema";
import { movimientosInventario, productos } from "../../inventario/infrastructure/schema";
import { negocios } from "../../negocios/infrastructure/schema";
import type { UnidadDeTrabajo } from "../application/puertos";
import { pagos, ventaItems, ventas } from "./schema";
import { leerTope } from "./topes";

/** `negocioId` y `miembroId` salen de la sesión. */
export function unidadDeTrabajoVentas(negocioId: string, miembroId: string): UnidadDeTrabajo {
  return (trabajo) =>
    conNegocio(negocioId, (tx) =>
      trabajo({
        async bloquearCaja() {
          return (await bloquearTurnoAbierto(tx, negocioId))?.id ?? null;
        },

        async bloquearProductos(ids) {
          // Orden fijo de bloqueo para evitar interbloqueos entre ventas simultáneas.
          const filas = await tx
            .select()
            .from(productos)
            .where(and(inArray(productos.id, ids), eq(productos.activo, true)))
            .orderBy(asc(productos.id))
            .for("update");

          // Se suma después de bloquear, para ver los movimientos ya confirmados.
          const saldos = await tx
            .select({
              productoId: movimientosInventario.productoId,
              total: sql<string>`sum(${movimientosInventario.cantidad})`,
            })
            .from(movimientosInventario)
            .where(inArray(movimientosInventario.productoId, ids))
            .groupBy(movimientosInventario.productoId);
          const existencias = new Map(saldos.map((s) => [s.productoId, aMilesimas(s.total)]));

          return filas.map((p) => ({
            id: p.id,
            nombre: p.nombre,
            precio: aCentavos(p.precio),
            costo: aCentavos(p.costo),
            existencias: existencias.get(p.id) ?? 0,
          }));
        },

        async buscarVentaPorClave(clave) {
          const [fila] = await tx
            .select({ id: ventas.id, numero: ventas.numero, total: ventas.total })
            .from(ventas)
            .where(eq(ventas.claveIdempotencia, clave));
          return fila ? { ...fila, total: aCentavos(fila.total) } : null;
        },

        topeDeDescuento: () => leerTope(tx, negocioId),

        async existeCliente(clienteId) {
          const [fila] = await tx
            .select({ id: clientes.id })
            .from(clientes)
            .where(and(eq(clientes.negocioId, negocioId), eq(clientes.id, clienteId)));
          return Boolean(fila);
        },

        async guardarVenta(venta, claveIdempotencia, turnoId) {
          // Se toma al final: bloquea la fila del negocio el menor tiempo posible.
          const [{ numero }] = await tx
            .update(negocios)
            .set({ ultimaVenta: sql`${negocios.ultimaVenta} + 1` })
            .where(eq(negocios.id, negocioId))
            .returning({ numero: negocios.ultimaVenta });

          const [{ id: ventaId }] = await tx
            .insert(ventas)
            .values({
              negocioId,
              numero,
              miembroId,
              clienteId: venta.clienteId,
              claveIdempotencia,
              total: deCentavos(venta.total),
              descuento: deCentavos(venta.descuento),
              motivoDescuento: venta.motivoDescuento,
            })
            .returning({ id: ventas.id });

          await tx.insert(ventaItems).values(
            venta.items.map((item) => ({
              negocioId,
              ventaId,
              productoId: item.productoId,
              cantidad: deMilesimas(item.cantidad),
              precioUnitario: deCentavos(item.precioUnitario),
              costoUnitario: deCentavos(item.costoUnitario),
              subtotal: deCentavos(item.subtotal),
            })),
          );

          if (venta.pagos.length > 0) {
            await tx.insert(pagos).values(
              venta.pagos.map((pago) => ({
                negocioId,
                ventaId,
                metodo: pago.metodo,
                monto: deCentavos(pago.monto),
                miembroId,
                turnoId: pago.metodo === "efectivo" ? turnoId : null,
              })),
            );
          }

          await tx.insert(movimientosInventario).values(
            venta.items.map((item) => ({
              negocioId,
              productoId: item.productoId,
              tipo: "venta" as const,
              cantidad: deMilesimas(-item.cantidad),
              ventaId,
            })),
          );

          return { id: ventaId, numero, total: venta.total };
        },
      }),
    );
}
