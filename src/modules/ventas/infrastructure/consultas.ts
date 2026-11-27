import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { conNegocio } from "../../../shared/db/negocio";
import { aCentavos, deCentavos } from "../../../shared/decimal";
import { clientes } from "../../clientes/infrastructure/schema";
import { productos } from "../../inventario/infrastructure/schema";
import { miembros, user } from "../../usuarios/infrastructure/schema";
import { calcularSaldo, sumarVigentes } from "../domain/cuenta";
import { suAnulacion, sumaVigente } from "./cobros";
import { anulacionesDePago, pagos, ventaItems, ventas } from "./schema";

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

// Quien anula no siempre es quien vendió: se une aparte.
const anulador = alias(miembros, "anulador");
const usuarioAnulador = alias(user, "usuario_anulador");

export function obtenerVenta(quien: Quien, ventaId: string) {
  return conNegocio(quien.negocioId, async (tx) => {
    const [venta] = await tx
      .select({
        ...resumen,
        clienteId: ventas.clienteId,
        cliente: clientes.nombre,
        descuento: ventas.descuento,
        motivoDescuento: ventas.motivoDescuento,
        anuladaEn: ventas.anuladaEn,
        anuladaPor: usuarioAnulador.name,
        motivoAnulacion: ventas.motivoAnulacion,
      })
      .from(ventas)
      .innerJoin(miembros, eq(miembros.id, ventas.miembroId))
      .innerJoin(user, eq(user.id, miembros.usuarioId))
      .leftJoin(clientes, eq(clientes.id, ventas.clienteId))
      .leftJoin(anulador, eq(anulador.id, ventas.anuladaPor))
      .leftJoin(usuarioAnulador, eq(usuarioAnulador.id, anulador.usuarioId))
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
        claveIdempotencia: pagos.claveIdempotencia,
        turnoId: pagos.turnoId,
        anuladoEn: anulacionesDePago.creadoEn,
        anuladoPor: usuarioAnulador.name,
        motivoAnulacion: anulacionesDePago.motivo,
        porVenta: anulacionesDePago.porVenta,
      })
      .from(pagos)
      .leftJoin(anulacionesDePago, suAnulacion)
      .leftJoin(anulador, eq(anulador.id, anulacionesDePago.miembroId))
      .leftJoin(usuarioAnulador, eq(usuarioAnulador.id, anulador.usuarioId))
      .where(eq(pagos.ventaId, ventaId))
      .orderBy(asc(pagos.creadoEn), asc(pagos.id));

    const montos = cobros.map((c) => ({
      metodo: c.metodo,
      monto: aCentavos(c.monto),
      anulado: c.anuladoEn !== null,
      porVenta: c.porVenta === true,
    }));
    const pagado = sumarVigentes(montos);
    const devuelto = montos.reduce((suma, c) => (c.porVenta ? suma + c.monto : suma), 0);
    const saldo = calcularSaldo({ estado: venta.estado, total: aCentavos(venta.total), pagado });

    return {
      ...venta,
      items,
      pagos: cobros.map(({ claveIdempotencia, ...pago }) => ({
        ...pago,
        esAbono: claveIdempotencia !== null,
      })),
      saldo: deCentavos(saldo),
      /** Suma de los productos, antes del descuento. */
      subtotal: deCentavos(aCentavos(venta.total) + aCentavos(venta.descuento)),
      /** Lo cobrado que sigue vigente: lo que habría que devolver al anular la venta. */
      cobrado: deCentavos(pagado),
      /** La parte en efectivo: lo que saldría de la caja. */
      efectivo: deCentavos(sumarVigentes(montos.filter((c) => c.metodo === "efectivo"))),
      /** Lo que se anuló junto con la venta. */
      devuelto: deCentavos(devuelto),
    };
  });
}

/**
 * Ventas con saldo pendiente, de la más antigua a la más nueva, con la misma
 * visibilidad que las ventas. Las anuladas no se deben.
 */
export function listarPendientes(quien: Quien, clienteId?: string) {
  return conNegocio(quien.negocioId, async (tx) => {
    const filas = await tx
      .select({
        ventaId: ventas.id,
        numero: ventas.numero,
        creadoEn: ventas.creadoEn,
        total: ventas.total,
        pagado: sumaVigente,
        clienteId: clientes.id,
        cliente: clientes.nombre,
      })
      .from(ventas)
      // Toda venta con saldo tiene cliente.
      .innerJoin(clientes, eq(clientes.id, ventas.clienteId))
      .leftJoin(pagos, eq(pagos.ventaId, ventas.id))
      .leftJoin(anulacionesDePago, suAnulacion)
      .where(
        and(
          visibles(quien),
          eq(ventas.estado, "completada"),
          clienteId ? eq(ventas.clienteId, clienteId) : undefined,
        ),
      )
      .groupBy(ventas.id, clientes.id)
      .having(sql`${ventas.total} > ${sumaVigente}`)
      .orderBy(asc(ventas.creadoEn), asc(ventas.numero));

    return filas.map(({ total, pagado, ...venta }) => ({
      ...venta,
      total,
      saldo: aCentavos(total) - aCentavos(pagado),
    }));
  });
}
