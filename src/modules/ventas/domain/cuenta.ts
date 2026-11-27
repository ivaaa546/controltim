/** Cuentas por cobrar. El saldo es el total de la venta menos sus pagos vigentes. Dinero en centavos. */
import { deCentavos } from "../../../shared/decimal";
import { ReglaDeVenta } from "./venta";

export type EstadoDeVenta = "completada" | "anulada";

export type Cuenta = { estado: EstadoDeVenta; total: number; pagado: number };

/** Un cobro anulado deja de contar como pagado. */
export const sumarVigentes = (cobros: { monto: number; anulado: boolean }[]) =>
  cobros.reduce((suma, cobro) => (cobro.anulado ? suma : suma + cobro.monto), 0);

/** Una venta anulada no se debe. */
export const calcularSaldo = ({ estado, total, pagado }: Cuenta) =>
  estado === "anulada" ? 0 : total - pagado;

/** Devuelve el saldo que quedará después del abono. */
export function aplicarAbono(cuenta: Cuenta, monto: number): number {
  if (cuenta.estado === "anulada") throw new ReglaDeVenta("La venta está anulada");
  if (monto <= 0) throw new ReglaDeVenta("El abono debe ser mayor que cero");

  const saldo = calcularSaldo(cuenta);
  if (saldo <= 0) throw new ReglaDeVenta("La venta ya está pagada");
  if (monto > saldo) throw new ReglaDeVenta(`El abono supera el saldo de ${deCentavos(saldo)}`);
  return saldo - monto;
}

export type VentaPendiente = {
  clienteId: string;
  cliente: string;
  saldo: number;
  creadoEn: Date;
};

export type Deudor = {
  clienteId: string;
  cliente: string;
  saldo: number;
  /** Fecha de la venta más antigua que aún se debe. */
  desde: Date;
  ventas: number;
};

/** Quién debe, cuánto y desde cuándo. Primero la deuda más antigua. */
export function agruparPorCliente(pendientes: VentaPendiente[]): Deudor[] {
  const porCliente = new Map<string, Deudor>();

  for (const { clienteId, cliente, saldo, creadoEn } of pendientes) {
    if (saldo <= 0) continue;
    const deudor = porCliente.get(clienteId);
    if (!deudor) {
      porCliente.set(clienteId, { clienteId, cliente, saldo, desde: creadoEn, ventas: 1 });
      continue;
    }
    deudor.saldo += saldo;
    deudor.ventas += 1;
    if (creadoEn < deudor.desde) deudor.desde = creadoEn;
  }

  return [...porCliente.values()].sort((a, b) => a.desde.getTime() - b.desde.getTime());
}
