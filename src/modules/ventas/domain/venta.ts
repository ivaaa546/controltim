/** Reglas de una venta. Sin base de datos ni framework. Dinero en centavos, cantidades en milésimas. */

export class ReglaDeVenta extends Error {
  override name = "ReglaDeVenta";
}

export const CAJA_CERRADA = "La caja está cerrada. Ábrela para cobrar en efectivo.";

export type MetodoPago = "efectivo" | "tarjeta" | "transferencia";

export type Item = {
  productoId: string;
  cantidad: number;
  precioUnitario: number;
  costoUnitario: number;
};

export type Pago = { metodo: MetodoPago; monto: number };

export type Venta = {
  items: (Item & { subtotal: number })[];
  pagos: Pago[];
  clienteId: string | null;
  total: number;
  saldo: number;
};

export const calcularSubtotal = (item: Pick<Item, "cantidad" | "precioUnitario">) =>
  Math.round((item.precioUnitario * item.cantidad) / 1000);

export const calcularTotal = (items: Pick<Item, "cantidad" | "precioUnitario">[]) =>
  items.reduce((suma, item) => suma + calcularSubtotal(item), 0);

export function crearVenta(datos: {
  items: Item[];
  pagos: Pago[];
  clienteId?: string | null;
}): Venta {
  if (datos.items.length === 0) throw new ReglaDeVenta("La venta no tiene productos");

  const items = datos.items.map((item) => {
    if (item.cantidad <= 0) throw new ReglaDeVenta("La cantidad debe ser mayor que cero");
    if (item.precioUnitario < 0) throw new ReglaDeVenta("El precio no puede ser negativo");
    return { ...item, subtotal: calcularSubtotal(item) };
  });

  if (datos.pagos.some((pago) => pago.monto <= 0)) {
    throw new ReglaDeVenta("Cada pago debe ser mayor que cero");
  }

  const total = calcularTotal(items);
  const pagado = datos.pagos.reduce((suma, pago) => suma + pago.monto, 0);
  const saldo = total - pagado;
  const clienteId = datos.clienteId ?? null;

  // El vuelto se calcula en pantalla; aquí solo se registra lo que se cobra.
  if (saldo < 0) throw new ReglaDeVenta("Los pagos superan el total");
  if (saldo > 0 && !clienteId) {
    throw new ReglaDeVenta("Una venta al crédito necesita un cliente");
  }

  return { items, pagos: datos.pagos, clienteId, total, saldo };
}
