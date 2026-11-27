import type { Venta } from "../domain/venta";

export type ProductoParaVenta = {
  id: string;
  nombre: string;
  precio: number;
  costo: number;
  existencias: number;
};

export type VentaRegistrada = { id: string; numero: number; total: number };

/** Operaciones disponibles dentro de una misma transacción. */
export type Repositorios = {
  /** Devuelve los productos activos y los bloquea hasta terminar la transacción. */
  bloquearProductos(ids: string[]): Promise<ProductoParaVenta[]>;
  buscarVentaPorClave(clave: string): Promise<VentaRegistrada | null>;
  /** Guarda la venta, sus pagos y la salida de inventario. */
  guardarVenta(venta: Venta, claveIdempotencia: string): Promise<VentaRegistrada>;
};

export type UnidadDeTrabajo = <T>(trabajo: (repos: Repositorios) => Promise<T>) => Promise<T>;
