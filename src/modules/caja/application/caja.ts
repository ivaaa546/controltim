import { z } from "zod";
import { aCentavos } from "../../../shared/decimal";
import { montoEscrito } from "../../../shared/monto";
import { alcanzaElEfectivo, ReglaDeCaja } from "../domain/caja";
import type { UnidadDeCaja } from "./puertos";

export const apertura = z.object({ claveIdempotencia: z.uuid(), fondo: montoEscrito });

export const nuevoMovimientoDeCaja = z.object({
  claveIdempotencia: z.uuid(),
  turnoId: z.uuid(),
  tipo: z.enum(["entrada", "salida"]),
  monto: montoEscrito.refine((texto) => Number(texto) > 0, "El monto debe ser mayor que cero"),
  motivo: z.string().trim().min(1, "Escribe el motivo").max(200, "El motivo es demasiado largo"),
});

export const cierre = z.object({
  turnoId: z.uuid(),
  contado: montoEscrito,
  nota: z.string().trim().max(200, "La nota es demasiado larga"),
});

export type Apertura = z.input<typeof apertura>;
export type NuevoMovimientoDeCaja = z.input<typeof nuevoMovimientoDeCaja>;
export type Cierre = z.input<typeof cierre>;

/** Abre un turno con el efectivo que queda en la caja para dar cambio. */
export async function abrirCaja(entrada: Apertura, unidadDeCaja: UnidadDeCaja): Promise<void> {
  const datos = apertura.parse(entrada);
  const fondo = aCentavos(datos.fondo);

  await unidadDeCaja(async (repos) => {
    if (await repos.abrirTurno({ fondo, claveIdempotencia: datos.claveIdempotencia })) return;

    // Un reintento de la misma apertura ya está hecho.
    const anterior = await repos.buscarAperturaPorClave(datos.claveIdempotencia);
    if (anterior?.fondo !== fondo) throw new ReglaDeCaja("La caja ya está abierta");
  });
}

/** Efectivo que entra o sale sin ser un cobro: un gasto, un retiro, cambio. */
export async function registrarMovimientoDeCaja(
  entrada: NuevoMovimientoDeCaja,
  unidadDeCaja: UnidadDeCaja,
): Promise<void> {
  const { claveIdempotencia, ...datos } = nuevoMovimientoDeCaja.parse(entrada);
  const movimiento = { ...datos, monto: aCentavos(datos.monto) };

  await unidadDeCaja(async (repos) => {
    // Primero el bloqueo: dos salidas a la vez no pueden llevarse el mismo efectivo.
    const turno = await repos.bloquearTurno(movimiento.turnoId);
    if (!turno) throw new ReglaDeCaja("No se encontró la caja");

    const anterior = await repos.buscarMovimientoPorClave(claveIdempotencia);
    if (anterior) {
      const esElMismo =
        anterior.turnoId === movimiento.turnoId &&
        anterior.tipo === movimiento.tipo &&
        anterior.monto === movimiento.monto &&
        anterior.motivo === movimiento.motivo;
      if (!esElMismo) {
        throw new ReglaDeCaja("Ese movimiento ya se registró con otros datos. Recarga la página.");
      }
      return;
    }

    if (turno.cerrado) throw new ReglaDeCaja("Esa caja ya se cerró");
    if (movimiento.tipo === "salida" && !alcanzaElEfectivo(turno.efectivo, movimiento.monto)) {
      throw new ReglaDeCaja("No hay tanto efectivo en la caja");
    }
    await repos.guardarMovimiento({ ...movimiento, claveIdempotencia });
  });
}

/** Cierra el turno guardando lo contado y lo que debía haber. */
export async function cerrarCaja(entrada: Cierre, unidadDeCaja: UnidadDeCaja): Promise<void> {
  const datos = cierre.parse(entrada);
  const contado = aCentavos(datos.contado);

  await unidadDeCaja(async (repos) => {
    // El mismo bloqueo de los cobros: ninguno entra mientras se cierra.
    const turno = await repos.bloquearTurno(datos.turnoId);
    if (!turno) throw new ReglaDeCaja("No se encontró la caja");
    if (turno.cerrado) {
      if (turno.contado !== contado) throw new ReglaDeCaja("La caja ya se cerró con otro monto");
      return;
    }

    await repos.cerrarTurno(datos.turnoId, {
      contado,
      esperado: turno.efectivo,
      nota: datos.nota || null,
    });
  });
}
