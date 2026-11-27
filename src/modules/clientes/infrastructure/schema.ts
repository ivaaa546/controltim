import { index, pgTable, text, unique } from "drizzle-orm/pg-core";
import { aislarPorNegocio, creadoEn, id } from "../../../shared/db/columnas";
import { negocioId } from "../../negocios/infrastructure/schema";

export const clientes = pgTable(
  "clientes",
  {
    id: id(),
    negocioId: negocioId(),
    nombre: text().notNull(),
    identificacionFiscal: text("identificacion_fiscal"),
    telefono: text(),
    creadoEn: creadoEn(),
  },
  (t) => [
    unique().on(t.negocioId, t.id),
    index().on(t.negocioId, t.nombre),
    aislarPorNegocio(),
  ],
);
