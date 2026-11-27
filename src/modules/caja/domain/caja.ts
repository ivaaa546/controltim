/** La caja: el efectivo del negocio, por turnos. Dinero en centavos. */

export class ReglaDeCaja extends Error {
  override name = "ReglaDeCaja";
}

export type TipoDeMovimiento = "entrada" | "salida";

/** Lo que pasó con el efectivo durante un turno. */
export type Arqueo = {
  fondo: number;
  /** Ventas y abonos recibidos en efectivo. */
  cobrado: number;
  /** Efectivo entregado por anulaciones. */
  devuelto: number;
  entradas: number;
  salidas: number;
};

/** Lo que debería haber en la caja. */
export const efectivoEsperado = ({ fondo, cobrado, devuelto, entradas, salidas }: Arqueo) =>
  fondo + cobrado - devuelto + entradas - salidas;

/** No puede salir más efectivo del que hay. */
export const alcanzaElEfectivo = (disponible: number, salida: number) => salida <= disponible;

/** Positiva: sobra dinero. Negativa: falta. */
export const calcularDiferencia = (contado: number, esperado: number) => contado - esperado;
