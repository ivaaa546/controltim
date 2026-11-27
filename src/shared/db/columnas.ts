import { sql } from "drizzle-orm";
import { numeric, pgPolicy, timestamp, uuid } from "drizzle-orm/pg-core";

export const id = () => uuid().primaryKey().default(sql`uuidv7()`);

export const creadoEn = () =>
  timestamp("creado_en", { withTimezone: true }).notNull().defaultNow();

export const dinero = (nombre: string) => numeric(nombre, { precision: 12, scale: 2 });

export const cantidad = (nombre: string) => numeric(nombre, { precision: 12, scale: 3 });

/** Negocio activo en la transacción actual. Lo fija `conNegocio`. */
const negocioActual = sql`nullif(current_setting('app.negocio_id', true), '')::uuid`;

/** Política de Row Level Security: cada negocio solo ve y escribe sus filas. */
export const aislarPorNegocio = (columna: string = "negocio_id") =>
  pgPolicy("aislamiento_por_negocio", {
    for: "all",
    to: "public",
    using: sql`${sql.identifier(columna)} = ${negocioActual}`,
    withCheck: sql`${sql.identifier(columna)} = ${negocioActual}`,
  });
