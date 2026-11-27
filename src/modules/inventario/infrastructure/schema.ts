import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  pgEnum,
  pgTable,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { aislarPorNegocio, cantidad, creadoEn, dinero, id } from "../../../shared/db/columnas";
import { negocioId } from "../../negocios/infrastructure/schema";

// Las claves foráneas incluyen negocio_id: RLS no impide referenciar filas de otro negocio.

export const categorias = pgTable(
  "categorias",
  {
    id: id(),
    negocioId: negocioId(),
    nombre: text().notNull(),
  },
  (t) => [
    unique().on(t.negocioId, t.id),
    unique().on(t.negocioId, t.nombre),
    aislarPorNegocio(),
  ],
);

export const productos = pgTable(
  "productos",
  {
    id: id(),
    negocioId: negocioId(),
    categoriaId: uuid("categoria_id"),
    codigo: text().notNull(),
    codigoBarras: text("codigo_barras"),
    nombre: text().notNull(),
    unidad: text().notNull().default("unidad"),
    costo: dinero("costo").notNull().default("0"),
    precio: dinero("precio").notNull(),
    stockMinimo: cantidad("stock_minimo").notNull().default("0"),
    activo: boolean().notNull().default(true),
    creadoEn: creadoEn(),
  },
  (t) => [
    unique().on(t.negocioId, t.id),
    unique().on(t.negocioId, t.codigo),
    unique().on(t.negocioId, t.codigoBarras),
    index().on(t.negocioId, t.nombre),
    foreignKey({
      columns: [t.negocioId, t.categoriaId],
      foreignColumns: [categorias.negocioId, categorias.id],
    }),
    check("productos_precio_no_negativo", sql`${t.precio} >= 0`),
    check("productos_costo_no_negativo", sql`${t.costo} >= 0`),
    aislarPorNegocio(),
  ],
);

export const tipoMovimiento = pgEnum("tipo_movimiento", ["entrada", "venta", "ajuste", "anulacion"]);

/** Historial de inventario. Las existencias son la suma de `cantidad`. */
export const movimientosInventario = pgTable(
  "movimientos_inventario",
  {
    id: id(),
    negocioId: negocioId(),
    productoId: uuid("producto_id").notNull(),
    tipo: tipoMovimiento().notNull(),
    cantidad: cantidad("cantidad").notNull(),
    ventaId: uuid("venta_id"),
    nota: text(),
    creadoEn: creadoEn(),
  },
  (t) => [
    index().on(t.negocioId, t.productoId),
    foreignKey({
      columns: [t.negocioId, t.productoId],
      foreignColumns: [productos.negocioId, productos.id],
    }),
    check("movimientos_cantidad_no_cero", sql`${t.cantidad} <> 0`),
    aislarPorNegocio(),
  ],
);
