/**
 * Rebaja sobre el total de una venta. Dinero en centavos; porcentajes en
 * centésimas: 1250 es 12.5 %.
 */
import { deCentavos } from "../../../shared/decimal";
import { ReglaDeVenta } from "./venta";

export type TipoDeDescuento = "monto" | "porcentaje";
export type DescuentoPedido = { tipo: TipoDeDescuento; valor: number };

const CIEN_POR_CIENTO = 10000;

const porcentajeDe = (subtotal: number, porcentaje: number) =>
  Math.round((subtotal * porcentaje) / CIEN_POR_CIENTO);

export const verPorcentaje = (porcentaje: number) =>
  deCentavos(porcentaje).replace(/\.?0+$/, "");

/** Cuánto dinero se rebaja. */
export function calcularDescuento(subtotal: number, { tipo, valor }: DescuentoPedido): number {
  if (valor < 0) throw new ReglaDeVenta("El descuento no puede ser negativo");
  if (tipo === "porcentaje") {
    if (valor > CIEN_POR_CIENTO) throw new ReglaDeVenta("El descuento no puede pasar del 100%");
    return porcentajeDe(subtotal, valor);
  }
  if (valor > subtotal) throw new ReglaDeVenta("El descuento supera el total");
  return valor;
}

/** `tope` es `null` para quien no tiene límite. */
export function exigirDentroDelTope(subtotal: number, descuento: number, tope: number | null) {
  // Se redondea igual que al descontar: el porcentaje justo del tope siempre vale.
  if (tope === null || descuento <= porcentajeDe(subtotal, tope)) return;
  throw new ReglaDeVenta(
    tope === 0
      ? "No tienes permiso para hacer descuentos"
      : `El descuento máximo que puedes dar es ${verPorcentaje(tope)}%`,
  );
}
