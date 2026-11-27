/** Reglas de existencias. Cantidades en milésimas. */

export class ReglaDeInventario extends Error {
  override name = "ReglaDeInventario";
}

export type Cambio =
  /** Mercadería que ingresa: se suma. */
  | { tipo: "entrada"; cantidad: number }
  /** Conteo físico: `cantidad` es lo que realmente hay. */
  | { tipo: "ajuste"; cantidad: number };

/** Devuelve la cantidad con signo que se anota en el historial. */
export function calcularMovimiento(existencias: number, cambio: Cambio): number {
  if (cambio.cantidad < 0) throw new ReglaDeInventario("La cantidad no puede ser negativa");

  if (cambio.tipo === "entrada") {
    if (cambio.cantidad === 0) {
      throw new ReglaDeInventario("La entrada debe ser mayor que cero");
    }
    return cambio.cantidad;
  }

  const diferencia = cambio.cantidad - existencias;
  if (diferencia === 0) {
    throw new ReglaDeInventario("El conteo coincide con las existencias: no hay nada que ajustar");
  }
  return diferencia;
}

export type Nivel = "agotado" | "bajo" | "normal";

export function nivelDeExistencias(existencias: number, minimo: number): Nivel {
  if (existencias <= 0) return "agotado";
  return existencias <= minimo ? "bajo" : "normal";
}
