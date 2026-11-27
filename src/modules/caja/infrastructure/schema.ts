import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { aislarPorNegocio, creadoEn, dinero, id } from "../../../shared/db/columnas";
import { negocioId } from "../../negocios/infrastructure/schema";
import { miembros } from "../../usuarios/infrastructure/schema";

/** Un turno va de la apertura al cierre. Solo puede haber uno abierto por negocio. */
export const turnosDeCaja = pgTable(
  "turnos_de_caja",
  {
    id: id(),
    negocioId: negocioId(),
    abiertoPor: uuid("abierto_por").notNull(),
    abiertoEn: timestamp("abierto_en", { withTimezone: true }).notNull().defaultNow(),
    fondoInicial: dinero("fondo_inicial").notNull(),
    claveIdempotencia: uuid("clave_idempotencia").notNull(),
    // Se llenan juntos al cerrar.
    cerradoPor: uuid("cerrado_por"),
    cerradoEn: timestamp("cerrado_en", { withTimezone: true }),
    efectivoContado: dinero("efectivo_contado"),
    /** Se guarda lo que debía haber al cerrar. */
    efectivoEsperado: dinero("efectivo_esperado"),
    notaCierre: text("nota_cierre"),
  },
  (t) => [
    unique().on(t.negocioId, t.id),
    unique().on(t.negocioId, t.claveIdempotencia),
    uniqueIndex("turnos_de_caja_uno_abierto")
      .on(t.negocioId)
      .where(sql`${t.cerradoEn} is null`),
    index().on(t.negocioId, t.abiertoEn),
    foreignKey({
      columns: [t.negocioId, t.abiertoPor],
      foreignColumns: [miembros.negocioId, miembros.id],
    }),
    foreignKey({
      columns: [t.negocioId, t.cerradoPor],
      foreignColumns: [miembros.negocioId, miembros.id],
    }),
    check("turnos_de_caja_fondo_no_negativo", sql`${t.fondoInicial} >= 0`),
    check("turnos_de_caja_contado_no_negativo", sql`${t.efectivoContado} >= 0`),
    check(
      "turnos_de_caja_cierre_completo",
      sql`num_nonnulls(${t.cerradoPor}, ${t.cerradoEn}, ${t.efectivoContado}, ${t.efectivoEsperado}) in (0, 4)`,
    ),
    aislarPorNegocio(),
  ],
);

export const tipoMovimientoDeCaja = pgEnum("tipo_movimiento_de_caja", ["entrada", "salida"]);

/** Efectivo que entra o sale sin ser un cobro ni una anulación. */
export const movimientosDeCaja = pgTable(
  "movimientos_de_caja",
  {
    id: id(),
    negocioId: negocioId(),
    turnoId: uuid("turno_id").notNull(),
    tipo: tipoMovimientoDeCaja().notNull(),
    monto: dinero("monto").notNull(),
    motivo: text().notNull(),
    miembroId: uuid("miembro_id").notNull(),
    claveIdempotencia: uuid("clave_idempotencia").notNull(),
    creadoEn: creadoEn(),
  },
  (t) => [
    unique().on(t.negocioId, t.claveIdempotencia),
    index().on(t.negocioId, t.turnoId),
    foreignKey({
      columns: [t.negocioId, t.turnoId],
      foreignColumns: [turnosDeCaja.negocioId, turnosDeCaja.id],
    }),
    foreignKey({
      columns: [t.negocioId, t.miembroId],
      foreignColumns: [miembros.negocioId, miembros.id],
    }),
    check("movimientos_de_caja_monto_positivo", sql`${t.monto} > 0`),
    aislarPorNegocio(),
  ],
);
