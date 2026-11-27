import { sql } from "drizzle-orm";
import { check, integer, numeric, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { aislarPorNegocio, creadoEn, id } from "../../../shared/db/columnas";

export const negocios = pgTable(
  "negocios",
  {
    id: id(),
    nombre: text().notNull(),
    /** Número de la última venta: cada negocio lleva su propia numeración. */
    ultimaVenta: integer("ultima_venta").notNull().default(0),
    /** Porcentaje máximo que un vendedor puede descontar en una venta. */
    descuentoMaximo: numeric("descuento_maximo_vendedor", { precision: 5, scale: 2 })
      .notNull()
      .default("0"),
    creadoEn: creadoEn(),
  },
  (t) => [
    check("negocios_descuento_maximo_valido", sql`${t.descuentoMaximo} between 0 and 100`),
    aislarPorNegocio("id"),
  ],
);

export const negocioId = () =>
  uuid("negocio_id")
    .notNull()
    .references(() => negocios.id);
