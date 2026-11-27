import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { conNegocio } from "../../../shared/db/negocio";
import { productos } from "../../inventario/infrastructure/schema";
import { miembros, user } from "../../usuarios/infrastructure/schema";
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
      .select(resumen)
      .from(ventas)
      .innerJoin(miembros, eq(miembros.id, ventas.miembroId))
      .innerJoin(user, eq(user.id, miembros.usuarioId))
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
      .select({ id: pagos.id, metodo: pagos.metodo, monto: pagos.monto })
      .from(pagos)
      .where(eq(pagos.ventaId, ventaId));

    return { ...venta, items, pagos: cobros };
  });
}
