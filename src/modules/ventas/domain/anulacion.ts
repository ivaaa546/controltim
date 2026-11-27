/** Anulaciones. Nada se borra: un cobro se revierte con un registro nuevo. Dinero en centavos. */
import { calcularSaldo, sumarVigentes, type Cuenta } from "./cuenta";
import { ReglaDeVenta, type MetodoPago } from "./venta";

export type CobroDeVenta = {
  id: string;
  monto: number;
  metodo: MetodoPago;
  /** Turno de caja que recibió el efectivo. `null` si no fue efectivo o es anterior a la caja. */
  turnoId: string | null;
  /** Registrado después de la venta; el dinero recibido al vender no es un abono. */
  esAbono: boolean;
  anulado: boolean;
};

/** Al anular una venta se anulan sus cobros vigentes y se devuelve ese dinero. */
export function calcularDevolucion(cobros: CobroDeVenta[]) {
  const vigentes = cobros.filter((cobro) => !cobro.anulado);
  return {
    cobros: vigentes,
    monto: sumarVigentes(vigentes),
    /** La parte que sale de la caja. */
    efectivo: sumarVigentes(vigentes.filter((cobro) => cobro.metodo === "efectivo")),
  };
}

/** Devuelve el saldo que quedará al anular el abono. */
export function saldoSinAbono(cuenta: Cuenta, abono: CobroDeVenta): number {
  if (!abono.esAbono) {
    throw new ReglaDeVenta("El dinero recibido al vender solo se devuelve anulando la venta");
  }
  return calcularSaldo({ ...cuenta, pagado: cuenta.pagado - abono.monto });
}

/**
 * Si al anular un abono sale efectivo de la caja abierta. El recibido en ese mismo
 * turno se descuenta solo; el de antes sale solo si quien anula dice que lo entrega.
 */
export function saleDeLaCaja(
  abono: CobroDeVenta,
  turnoAbierto: string | null,
  entregaEfectivo: boolean | undefined,
): boolean {
  if (abono.metodo !== "efectivo") return false;
  if (turnoAbierto !== null && abono.turnoId === turnoAbierto) return true;
  if (entregaEfectivo === undefined) {
    throw new ReglaDeVenta("Indica si entregas el efectivo al cliente");
  }
  return entregaEfectivo;
}
