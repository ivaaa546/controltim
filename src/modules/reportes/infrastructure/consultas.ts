import "server-only";
import { and, eq, sql, type AnyColumn } from "drizzle-orm";
import { conNegocio } from "../../../shared/db/negocio";
import { aCentavos, aMilesimas } from "../../../shared/decimal";
import { movimientosInventario, productos } from "../../inventario/infrastructure/schema";
import { suAnulacion, sumaVigente } from "../../ventas/infrastructure/cobros";
import { anulacionesDePago, pagos, ventaItems, ventas } from "../../ventas/infrastructure/schema";
import type { Rango } from "../domain/periodo";

/** Desde el inicio del primer día hasta el final del último, en la hora del negocio. */
const enPeriodo = (columna: AnyColumn, { desde, hasta }: Rango, zona: string) =>
  and(
    sql`${columna} >= (${desde}::date)::timestamp at time zone ${zona}`,
    sql`${columna} < (${hasta}::date + 1)::timestamp at time zone ${zona}`,
  );

/**
 * Cifras de un periodo y estado actual del inventario. Lo anulado no cuenta en
 * el periodo en que se registró. Incluye costos: solo para administradores.
 */
export function obtenerReporte(negocioId: string, rango: Rango, zona: string) {
  const vendidas = and(
    eq(ventas.negocioId, negocioId),
    eq(ventas.estado, "completada"),
    enPeriodo(ventas.creadoEn, rango, zona),
  );
  const conteo = (estado: "completada" | "anulada") =>
    sql<number>`(count(*) filter (where ${ventas.estado} = ${estado}))::int`;
  const importe = (estado: "completada" | "anulada") =>
    sql<string>`coalesce(sum(${ventas.total}) filter (where ${ventas.estado} = ${estado}), 0.00)`;

  return conNegocio(negocioId, async (tx) => {
    const [totales] = await tx
      .select({
        cantidad: conteo("completada"),
        total: importe("completada"),
        descuentos: sql<string>`coalesce(sum(${ventas.descuento}) filter (where ${ventas.estado} = 'completada'), 0.00)`,
        anuladas: conteo("anulada"),
        totalAnulado: importe("anulada"),
      })
      .from(ventas)
      .where(and(eq(ventas.negocioId, negocioId), enPeriodo(ventas.creadoEn, rango, zona)));

    // Lo ya pagado de las ventas del periodo, sin importar cuándo se pagó.
    const [{ pagado }] = await tx
      .select({ pagado: sumaVigente })
      .from(pagos)
      .innerJoin(ventas, eq(ventas.id, pagos.ventaId))
      .leftJoin(anulacionesDePago, suAnulacion)
      .where(vendidas);

    // Lo recibido en el periodo, aunque la venta sea anterior.
    const cobrado = await tx
      .select({ metodo: pagos.metodo, monto: sumaVigente })
      .from(pagos)
      .leftJoin(anulacionesDePago, suAnulacion)
      .where(and(eq(pagos.negocioId, negocioId), enPeriodo(pagos.creadoEn, rango, zona)))
      .groupBy(pagos.metodo);

    const vendido = await tx
      .select({
        nombre: productos.nombre,
        unidad: productos.unidad,
        cantidad: sql<string>`sum(${ventaItems.cantidad})`,
        vendido: sql<string>`sum(${ventaItems.subtotal})`,
        costo: sql<string>`sum(round(${ventaItems.costoUnitario} * ${ventaItems.cantidad}, 2))`,
        sinCosto: sql<boolean>`bool_or(${ventaItems.costoUnitario} = 0)`,
      })
      .from(ventaItems)
      .innerJoin(ventas, eq(ventas.id, ventaItems.ventaId))
      .innerJoin(productos, eq(productos.id, ventaItems.productoId))
      .where(vendidas)
      .groupBy(productos.id);

    const inventario = await tx
      .select({
        id: productos.id,
        nombre: productos.nombre,
        unidad: productos.unidad,
        activo: productos.activo,
        minimo: productos.stockMinimo,
        costo: productos.costo,
        precio: productos.precio,
        existencias: sql<string>`coalesce(sum(${movimientosInventario.cantidad}), 0)`,
      })
      .from(productos)
      .leftJoin(movimientosInventario, eq(movimientosInventario.productoId, productos.id))
      .where(eq(productos.negocioId, negocioId))
      .groupBy(productos.id);

    const total = aCentavos(totales.total);
    return {
      ventas: {
        cantidad: totales.cantidad,
        total,
        pendiente: total - aCentavos(pagado),
        descuentos: aCentavos(totales.descuentos),
        anuladas: totales.anuladas,
        totalAnulado: aCentavos(totales.totalAnulado),
      },
      cobrado: Object.fromEntries(cobrado.map((c) => [c.metodo, aCentavos(c.monto)])),
      productos: vendido.map((p) => ({
        ...p,
        cantidad: aMilesimas(p.cantidad),
        vendido: aCentavos(p.vendido),
        costo: aCentavos(p.costo),
      })),
      inventario: inventario.map((p) => ({
        ...p,
        existencias: aMilesimas(p.existencias),
        minimo: aMilesimas(p.minimo),
        costo: aCentavos(p.costo),
        precio: aCentavos(p.precio),
      })),
    };
  });
}
