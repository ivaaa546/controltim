/** Cálculos de los reportes. Dinero en centavos, cantidades en milésimas. */
import { nivelDeExistencias } from "../../inventario/domain/movimiento";
import { calcularSubtotal } from "../../ventas/domain/venta";

export type ProductoVendido = {
  nombre: string;
  unidad: string;
  cantidad: number;
  vendido: number;
  costo: number;
  /** Alguna de esas unidades se vendió sin costo registrado. */
  sinCosto: boolean;
};

/**
 * Ganancia es lo vendido menos lo que costó, con el costo del día de cada venta.
 * Los descuentos son sobre el total de la venta: no se reparten entre productos.
 */
export function resumirProductos(productos: ProductoVendido[], descuentos = 0) {
  const vendido = productos.reduce((suma, p) => suma + p.vendido, 0) - descuentos;
  const costo = productos.reduce((suma, p) => suma + p.costo, 0);

  return {
    descuentos,
    vendido,
    costo,
    ganancia: vendido - costo,
    /** Con un decimal; `null` si no se vendió nada. */
    margen: vendido === 0 ? null : Math.round(((vendido - costo) / vendido) * 1000) / 10,
    /** Con alguno así, la ganancia real es menor. */
    sinCosto: productos.filter((p) => p.sinCosto).length,
    masVendidos: [...productos]
      .sort((a, b) => b.vendido - a.vendido || a.nombre.localeCompare(b.nombre, "es"))
      .map((p) => ({ ...p, ganancia: p.vendido - p.costo })),
  };
}

export type ProductoEnExistencia = {
  id: string;
  nombre: string;
  unidad: string;
  activo: boolean;
  existencias: number;
  minimo: number;
  costo: number;
  precio: number;
};

export function resumirInventario(productos: ProductoEnExistencia[]) {
  const valorar = (campo: "costo" | "precio") =>
    productos.reduce(
      (suma, p) =>
        suma + calcularSubtotal({ cantidad: p.existencias, precioUnitario: p[campo] }),
      0,
    );

  return {
    alCosto: valorar("costo"),
    alPrecio: valorar("precio"),
    // Los no disponibles cuentan en el valor, pero no hace falta reponerlos.
    porAgotarse: productos
      .filter((p) => p.activo && nivelDeExistencias(p.existencias, p.minimo) !== "normal")
      .sort((a, b) => a.existencias - b.existencias || a.nombre.localeCompare(b.nombre, "es")),
  };
}
