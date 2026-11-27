/** Cálculos del carrito en el navegador. El servidor vuelve a validar todo al cobrar. */
import { aCentavos, aMilesimas, deMilesimas } from "../../../shared/decimal";
import { calcularSubtotal, type MetodoPago } from "../domain/venta";

export type ProductoEnVenta = {
  id: string;
  codigo: string;
  codigoBarras: string | null;
  nombre: string;
  unidad: string;
  precio: string;
  existencias: string;
};

export type Linea = { producto: ProductoEnVenta; cantidad: string };

/** Cantidad escrita (admite coma) en milésimas, o `null` si no es válida. */
export function leerCantidad(texto: string): number | null {
  const limpio = texto.trim().replace(",", ".");
  return /^\d{1,9}(\.\d{1,3})?$/.test(limpio) ? aMilesimas(limpio) : null;
}

const comoTexto = (milesimas: number) => deMilesimas(milesimas).replace(/\.?0+$/, "");

/** Suma una unidad, o lo que quede si hay menos de una. */
export function agregar(lineas: Linea[], producto: ProductoEnVenta): Linea[] {
  const disponibles = aMilesimas(producto.existencias);
  if (disponibles <= 0) return lineas;

  const actual = lineas.find((l) => l.producto.id === producto.id);
  if (!actual) {
    return [...lineas, { producto, cantidad: comoTexto(Math.min(1000, disponibles)) }];
  }

  return cambiar(lineas, producto.id, comoTexto((leerCantidad(actual.cantidad) ?? 0) + 1000));
}

export const cambiar = (lineas: Linea[], productoId: string, cantidad: string) =>
  lineas.map((l) => (l.producto.id === productoId ? { ...l, cantidad } : l));

/** Para los botones − y +. No baja de una unidad: quitar es una acción aparte. */
export function sumar(lineas: Linea[], productoId: string, unidades: 1 | -1) {
  const linea = lineas.find((l) => l.producto.id === productoId);
  if (!linea) return lineas;

  const actual = leerCantidad(linea.cantidad) ?? 0;
  const nueva = actual + unidades * 1000;
  return nueva > 0 ? cambiar(lineas, productoId, comoTexto(nueva)) : lineas;
}

export function problema({ producto, cantidad }: Linea): string | null {
  const pedida = leerCantidad(cantidad);
  if (pedida === null || pedida === 0) return "Escribe una cantidad válida";
  if (pedida > aMilesimas(producto.existencias)) {
    return `Solo hay ${comoTexto(aMilesimas(producto.existencias))}`;
  }
  return null;
}

export const subtotal = ({ producto, cantidad }: Linea) =>
  calcularSubtotal({
    cantidad: leerCantidad(cantidad) ?? 0,
    precioUnitario: aCentavos(producto.precio),
  });

export const totalDelCarrito = (lineas: Linea[]) =>
  lineas.reduce((suma, linea) => suma + subtotal(linea), 0);

/** Monto escrito (admite coma) en centavos, o `null` si no es válido. */
export function leerMonto(texto: string): number | null {
  const limpio = texto.trim().replace(",", ".");
  return /^\d{1,10}(\.\d{1,2})?$/.test(limpio) ? aCentavos(limpio) : null;
}

/** Cuánto paga el cliente al momento de la venta. */
export type Cobrar = "todo" | "parte" | "nada";

/**
 * Pagos que se envían al cobrar. `null` si el monto parcial no sirve:
 * debe ser mayor que cero y no superar el total.
 */
export function pagosAlVender(
  cobrar: Cobrar,
  total: number,
  parte: string,
  metodo: MetodoPago,
): { metodo: MetodoPago; monto: number }[] | null {
  if (cobrar === "nada") return [];
  if (cobrar === "todo") return total > 0 ? [{ metodo, monto: total }] : [];

  const monto = leerMonto(parte);
  return monto !== null && monto > 0 && monto <= total ? [{ metodo, monto }] : null;
}

/**
 * Cambio a entregar, en centavos. Negativo: falta dinero. Vacío: pago exacto.
 * `null` si lo escrito no es un monto.
 */
export function calcularCambio(total: number, recibido: string): number | null {
  if (!recibido.trim()) return 0;
  const monto = leerMonto(recibido);
  return monto === null ? null : monto - total;
}
