import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { aislarPorNegocio, cantidad, creadoEn, dinero, id } from "../../../shared/db/columnas";
import { turnosDeCaja } from "../../caja/infrastructure/schema";
import { clientes } from "../../clientes/infrastructure/schema";
import { productos } from "../../inventario/infrastructure/schema";
import { negocioId } from "../../negocios/infrastructure/schema";
import { miembros } from "../../usuarios/infrastructure/schema";

export const estadoVenta = pgEnum("estado_venta", ["completada", "anulada"]);
export const metodoPago = pgEnum("metodo_pago", ["efectivo", "tarjeta", "transferencia"]);

export const ventas = pgTable(
  "ventas",
  {
    id: id(),
    negocioId: negocioId(),
    numero: integer().notNull(),
    /** Quién vendió. */
    miembroId: uuid("miembro_id").notNull(),
    clienteId: uuid("cliente_id"),
    claveIdempotencia: uuid("clave_idempotencia").notNull(),
    estado: estadoVenta().notNull().default("completada"),
    /** Suma de los productos menos el descuento. */
    total: dinero("total").notNull(),
    descuento: dinero("descuento").notNull().default("0"),
    motivoDescuento: text("motivo_descuento"),
    // Solo en ventas anuladas: cuándo, quién y por qué.
    anuladaEn: timestamp("anulada_en", { withTimezone: true }),
    anuladaPor: uuid("anulada_por"),
    motivoAnulacion: text("motivo_anulacion"),
    creadoEn: creadoEn(),
  },
  (t) => [
    unique().on(t.negocioId, t.id),
    unique().on(t.negocioId, t.claveIdempotencia),
    unique().on(t.negocioId, t.numero),
    foreignKey({
      columns: [t.negocioId, t.miembroId],
      foreignColumns: [miembros.negocioId, miembros.id],
    }),
    index().on(t.negocioId, t.creadoEn),
    foreignKey({
      columns: [t.negocioId, t.clienteId],
      foreignColumns: [clientes.negocioId, clientes.id],
    }),
    foreignKey({
      columns: [t.negocioId, t.anuladaPor],
      foreignColumns: [miembros.negocioId, miembros.id],
    }),
    check("ventas_total_no_negativo", sql`${t.total} >= 0`),
    check("ventas_descuento_no_negativo", sql`${t.descuento} >= 0`),
    check(
      "ventas_anulacion_completa",
      sql`num_nonnulls(${t.anuladaEn}, ${t.anuladaPor}, ${t.motivoAnulacion}) = case when ${t.estado} = 'anulada' then 3 else 0 end`,
    ),
    aislarPorNegocio(),
  ],
);

export const ventaItems = pgTable(
  "venta_items",
  {
    id: id(),
    negocioId: negocioId(),
    ventaId: uuid("venta_id").notNull(),
    productoId: uuid("producto_id").notNull(),
    cantidad: cantidad("cantidad").notNull(),
    // Precio y costo se copian: cambiar el producto no altera ventas pasadas.
    precioUnitario: dinero("precio_unitario").notNull(),
    costoUnitario: dinero("costo_unitario").notNull(),
    subtotal: dinero("subtotal").notNull(),
  },
  (t) => [
    index().on(t.negocioId, t.ventaId),
    foreignKey({
      columns: [t.negocioId, t.ventaId],
      foreignColumns: [ventas.negocioId, ventas.id],
    }),
    foreignKey({
      columns: [t.negocioId, t.productoId],
      foreignColumns: [productos.negocioId, productos.id],
    }),
    check("venta_items_cantidad_positiva", sql`${t.cantidad} > 0`),
    aislarPorNegocio(),
  ],
);

/** Lo que falte por pagar de una venta (total - pagos vigentes) es la cuenta por cobrar. */
export const pagos = pgTable(
  "pagos",
  {
    id: id(),
    negocioId: negocioId(),
    ventaId: uuid("venta_id").notNull(),
    metodo: metodoPago().notNull(),
    monto: dinero("monto").notNull(),
    /** Quién recibió el dinero. Vacío en los pagos anteriores a este dato. */
    miembroId: uuid("miembro_id"),
    /** Turno de caja que recibió el efectivo. Vacío en los pagos anteriores a la caja. */
    turnoId: uuid("turno_id"),
    /** Solo en abonos: evita registrar dos veces el mismo al reintentar. */
    claveIdempotencia: uuid("clave_idempotencia"),
    creadoEn: creadoEn(),
  },
  (t) => [
    unique().on(t.negocioId, t.id),
    unique().on(t.negocioId, t.claveIdempotencia),
    index().on(t.negocioId, t.ventaId),
    foreignKey({
      columns: [t.negocioId, t.ventaId],
      foreignColumns: [ventas.negocioId, ventas.id],
    }),
    foreignKey({
      columns: [t.negocioId, t.miembroId],
      foreignColumns: [miembros.negocioId, miembros.id],
    }),
    foreignKey({
      columns: [t.negocioId, t.turnoId],
      foreignColumns: [turnosDeCaja.negocioId, turnosDeCaja.id],
    }),
    index().on(t.negocioId, t.turnoId),
    check("pagos_monto_positivo", sql`${t.monto} > 0`),
    check("pagos_turno_solo_efectivo", sql`${t.turnoId} is null or ${t.metodo} = 'efectivo'`),
    aislarPorNegocio(),
  ],
);

/**
 * Revierte un pago sin tocarlo: mientras exista esta fila, el pago no cuenta.
 * El pago conserva su fecha y la anulación la suya, para cuadrar la caja.
 */
export const anulacionesDePago = pgTable(
  "anulaciones_de_pago",
  {
    id: id(),
    negocioId: negocioId(),
    pagoId: uuid("pago_id").notNull(),
    /** Quién anuló. */
    miembroId: uuid("miembro_id").notNull(),
    motivo: text().notNull(),
    /** Turno de caja del que salió el efectivo. Vacío si no salió dinero de la caja. */
    turnoId: uuid("turno_id"),
    /** `true` si se anuló junto con toda la venta. */
    porVenta: boolean("por_venta").notNull(),
    creadoEn: creadoEn(),
  },
  (t) => [
    // Un pago se anula una sola vez.
    unique().on(t.negocioId, t.pagoId),
    index().on(t.negocioId, t.turnoId),
    foreignKey({
      columns: [t.negocioId, t.turnoId],
      foreignColumns: [turnosDeCaja.negocioId, turnosDeCaja.id],
    }),
    foreignKey({
      columns: [t.negocioId, t.pagoId],
      foreignColumns: [pagos.negocioId, pagos.id],
    }),
    foreignKey({
      columns: [t.negocioId, t.miembroId],
      foreignColumns: [miembros.negocioId, miembros.id],
    }),
    aislarPorNegocio(),
  ],
);
