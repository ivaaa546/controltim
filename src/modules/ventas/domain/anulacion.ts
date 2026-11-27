/** Anulaciones. Nada se borra: un cobro se revierte con un registro nuevo. Dinero en centavos. */
import { calcularSaldo, sumarVigentes, type Cuenta } from "./cuenta";
import { ReglaDeVenta } from "./venta";

export type CobroDeVenta = {
  id: string;
  monto: number;
  /** Registrado después de la venta; el dinero recibido al vender no es un abono. */
  esAbono: boolean;
  anulado: boolean;
};

/** Al anular una venta se anulan sus cobros vigentes y se devuelve ese dinero. */
export function calcularDevolucion(cobros: CobroDeVenta[]) {
  return {
    cobroIds: cobros.filter((cobro) => !cobro.anulado).map((cobro) => cobro.id),
    monto: sumarVigentes(cobros),
  };
}

/** Devuelve el saldo que quedará al anular el abono. */
export function saldoSinAbono(cuenta: Cuenta, abono: CobroDeVenta): number {
  if (!abono.esAbono) {
    throw new ReglaDeVenta("El dinero recibido al vender solo se devuelve anulando la venta");
  }
  return calcularSaldo({ ...cuenta, pagado: cuenta.pagado - abono.monto });
}
