import type { MetodoPago } from "../domain/venta";

export const nombreDeMetodo: Record<MetodoPago, string> = {
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  transferencia: "Transferencia",
};
