import "server-only";
import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { conNegocio } from "../../../shared/db/negocio";
import { miembros, user } from "../../usuarios/infrastructure/schema";
import { movimientosDeCaja, turnosDeCaja } from "./schema";
import { arquearTurno } from "./turno";

// Quien cierra no siempre es quien abrió: se une aparte.
const cerrador = alias(miembros, "cerrador");
const usuarioCerrador = alias(user, "usuario_cerrador");

const columnas = {
  id: turnosDeCaja.id,
  abiertoEn: turnosDeCaja.abiertoEn,
  abiertoPor: user.name,
  fondoInicial: turnosDeCaja.fondoInicial,
  cerradoEn: turnosDeCaja.cerradoEn,
  cerradoPor: usuarioCerrador.name,
  efectivoContado: turnosDeCaja.efectivoContado,
  efectivoEsperado: turnosDeCaja.efectivoEsperado,
  notaCierre: turnosDeCaja.notaCierre,
};

/** El turno abierto, o `null` si la caja está cerrada. Sin totales: lo ve cualquiera. */
export function turnoAbierto(negocioId: string) {
  return conNegocio(negocioId, async (tx) => {
    const [turno] = await tx
      .select({
        id: turnosDeCaja.id,
        abiertoEn: turnosDeCaja.abiertoEn,
        abiertoPor: user.name,
        fondoInicial: turnosDeCaja.fondoInicial,
      })
      .from(turnosDeCaja)
      .innerJoin(miembros, eq(miembros.id, turnosDeCaja.abiertoPor))
      .innerJoin(user, eq(user.id, miembros.usuarioId))
      .where(and(eq(turnosDeCaja.negocioId, negocioId), isNull(turnosDeCaja.cerradoEn)));
    return turno ?? null;
  });
}

/** Cuándo, quién y cuánto se contó la última vez. Sin lo esperado: lo ve cualquiera. */
export function ultimoCierre(negocioId: string) {
  return conNegocio(negocioId, async (tx) => {
    const [turno] = await tx
      .select({
        cerradoEn: turnosDeCaja.cerradoEn,
        cerradoPor: user.name,
        efectivoContado: turnosDeCaja.efectivoContado,
      })
      .from(turnosDeCaja)
      .innerJoin(miembros, eq(miembros.id, turnosDeCaja.cerradoPor))
      .innerJoin(user, eq(user.id, miembros.usuarioId))
      .where(and(eq(turnosDeCaja.negocioId, negocioId), isNotNull(turnosDeCaja.cerradoEn)))
      .orderBy(desc(turnosDeCaja.cerradoEn))
      .limit(1);
    return turno ?? null;
  });
}

/** Turnos cerrados, del más reciente al más antiguo. Solo para administradores. */
export function listarCierres(negocioId: string) {
  return conNegocio(negocioId, (tx) =>
    tx
      .select(columnas)
      .from(turnosDeCaja)
      .innerJoin(miembros, eq(miembros.id, turnosDeCaja.abiertoPor))
      .innerJoin(user, eq(user.id, miembros.usuarioId))
      .innerJoin(cerrador, eq(cerrador.id, turnosDeCaja.cerradoPor))
      .innerJoin(usuarioCerrador, eq(usuarioCerrador.id, cerrador.usuarioId))
      .where(and(eq(turnosDeCaja.negocioId, negocioId), isNotNull(turnosDeCaja.cerradoEn)))
      .orderBy(desc(turnosDeCaja.abiertoEn))
      .limit(30),
  );
}

/** Un turno con sus totales. Solo para administradores. */
export function obtenerTurno(negocioId: string, turnoId: string) {
  return conNegocio(negocioId, async (tx) => {
    const [turno] = await tx
      .select(columnas)
      .from(turnosDeCaja)
      .innerJoin(miembros, eq(miembros.id, turnosDeCaja.abiertoPor))
      .innerJoin(user, eq(user.id, miembros.usuarioId))
      .leftJoin(cerrador, eq(cerrador.id, turnosDeCaja.cerradoPor))
      .leftJoin(usuarioCerrador, eq(usuarioCerrador.id, cerrador.usuarioId))
      .where(and(eq(turnosDeCaja.negocioId, negocioId), eq(turnosDeCaja.id, turnoId)));
    if (!turno) return null;

    return { ...turno, arqueo: await arquearTurno(tx, negocioId, turno) };
  });
}

export function listarMovimientosDeCaja(negocioId: string, turnoId: string) {
  return conNegocio(negocioId, (tx) =>
    tx
      .select({
        id: movimientosDeCaja.id,
        tipo: movimientosDeCaja.tipo,
        monto: movimientosDeCaja.monto,
        motivo: movimientosDeCaja.motivo,
        creadoEn: movimientosDeCaja.creadoEn,
        autor: user.name,
      })
      .from(movimientosDeCaja)
      .innerJoin(miembros, eq(miembros.id, movimientosDeCaja.miembroId))
      .innerJoin(user, eq(user.id, miembros.usuarioId))
      .where(
        and(eq(movimientosDeCaja.negocioId, negocioId), eq(movimientosDeCaja.turnoId, turnoId)),
      )
      .orderBy(desc(movimientosDeCaja.creadoEn), desc(movimientosDeCaja.id)),
  );
}
