import type { TipoDeMovimiento } from "../domain/caja";

export type TurnoBloqueado = {
  cerrado: boolean;
  /** Lo contado al cerrar; `null` mientras está abierto. */
  contado: number | null;
  /** Lo que debería haber en la caja. */
  efectivo: number;
};

export type MovimientoDeCaja = {
  turnoId: string;
  tipo: TipoDeMovimiento;
  monto: number;
  motivo: string;
};

/** Operaciones de caja dentro de una misma transacción. Quién las hace lo fija la unidad. */
export type RepositoriosDeCaja = {
  /** `false` si no se abrió: ya había un turno abierto o la clave ya se usó. */
  abrirTurno(turno: { fondo: number; claveIdempotencia: string }): Promise<boolean>;
  buscarAperturaPorClave(clave: string): Promise<{ fondo: number } | null>;
  /** Bloquea el turno hasta terminar la transacción. `null` si no existe en el negocio. */
  bloquearTurno(turnoId: string): Promise<TurnoBloqueado | null>;
  buscarMovimientoPorClave(clave: string): Promise<MovimientoDeCaja | null>;
  guardarMovimiento(movimiento: MovimientoDeCaja & { claveIdempotencia: string }): Promise<void>;
  cerrarTurno(
    turnoId: string,
    cierre: { contado: number; esperado: number; nota: string | null },
  ): Promise<void>;
};

export type UnidadDeCaja = <T>(trabajo: (repos: RepositoriosDeCaja) => Promise<T>) => Promise<T>;
