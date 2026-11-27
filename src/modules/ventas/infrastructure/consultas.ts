import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { conNegocio } from "../../../shared/db/negocio";
import { aCentavos, deCentavos } from "../../../shared/decimal";
import { clientes } from "../../clientes/infrastructure/schema";
import { productos } from "../../inventario/infrastructure/schema";
import { miembros, user } from "../../usuarios/infrastructure/schema";
import { calcularSaldo } from "../domain/cuenta";
import { pagos, ventaItems, ventas } from "./schema";

/** Un administrador ve todas las ventas; un vendedor, solo las suyas. */
export type Quien = { negocioId: string; miembroId: string; rol: "admin" | "vendedor" };

const visibles = ({ negocioId, miembroId, rol }: Quien) =>
  and(
    eq(ventas.negocioId, negocioId),
    rol === "admin" ? undefined : eq(ventas.miembroId, miembroId),
  );

const resumen = {
  id: ventas.id,
  numero: ventas.numero,
  total: ventas.total,
  estado: ventas.estado,
  creadoEn: ventas.creadoEn,
  vendedor: user.name,
};

export function listarVentas(quien: Quien) {
  return conNegocio(quien.negocioId, (tx) =>
    tx
      .select(resumen)
      .from(ventas)
      .innerJoin(miembros, eq(miembros.id, ventas.miembroId))
      .innerJoin(user, eq(user.id, miembros.usuarioId))
      .where(visibles(quien))
      .orderBy(desc(ventas.numero))
      .limit(50),
  );
}

export function obtenerVenta(quien: Quien, ventaId: string) {
  return conNegocio(quien.negocioId, async (tx) => {
    const [venta] = await tx
      .select({ ...resumen, clienteId: ventas.clienteId, cliente: clientes.nombre })
      .from(ventas)
      .innerJoin(miembros, eq(miembros.id, ventas.miembroId))
      .innerJoin(user, eq(user.id, miembros.usuarioId))
      .leftJoin(clientes, eq(clientes.id, ventas.clienteId))
      .where(and(visibles(quien), eq(ventas.id, ventaId)));
    if (!venta) return null;

    const items = await tx
      .select({
        id: ventaItems.id,
        nombre: productos.nombre,
        unidad: productos.unidad,
        cantidad: ventaItems.cantidad,
        precioUnitario: ventaItems.precioUnitario,
        subtotal: ventaItems.subtotal,
      })
      .from(ventaItems)
      .innerJoin(productos, eq(productos.id, ventaItems.productoId))
      .where(eq(ventaItems.ventaId, ventaId))
      .orderBy(asc(ventaItems.id));

    const cobros = await tx
      .select({
        id: pagos.id,
        metodo: pagos.metodo,
        monto: pagos.monto,
        creadoEn: pagos.creadoEn,
      })
      .from(pagos)
      .where(eq(pagos.ventaId, ventaId))
      .orderBy(asc(pagos.creadoEn), asc(pagos.id));

    const saldo = calcularSaldo({
      estado: venta.estado,
      total: aCentavos(venta.total),
      pagado: cobros.reduce((suma, pago) => suma + aCentavos(pago.monto), 0),
    });

    return { ...venta, items, pagos: cobros, saldo: deCentavos(saldo) };
  });
}

/**
 * Ventas con saldo pendiente, de la más antigua a la más nueva, con la misma
 * visibilidad que las ventas. Las anuladas no se deben.
 */
export function listarPendientes(quien: Quien, clienteId?: string) {
  const pagado = sql`coalesce(sum(${pagos.monto}), 0.00)`;

  return conNegocio(quien.negocioId, async (tx) => {
    const filas = await tx
      .select({
        ventaId: ventas.id,
        numero: ventas.numero,
        creadoEn: ventas.creadoEn,
        total: ventas.total,
        pagado: sql<string>`${pagado}`,
        clienteId: clientes.id,
        cliente: clientes.nombre,
      })
      .from(ventas)
      // Toda venta con saldo tiene cliente.
      .innerJoin(clientes, eq(clientes.id, ventas.clienteId))
      .leftJoin(pagos, eq(pagos.ventaId, ventas.id))
      .where(
        and(
          visibles(quien),
          eq(ventas.estado, "completada"),
          clienteId ? eq(ventas.clienteId, clienteId) : undefined,
        ),
      )
      .groupBy(ventas.id, clientes.id)
      .having(sql`${ventas.total} > ${pagado}`)
      .orderBy(asc(ventas.creadoEn), asc(ventas.numero));

    return filas.map(({ total, pagado, ...venta }) => ({
      ...venta,
      total,
      saldo: aCentavos(total) - aCentavos(pagado),
    }));
  });
}
