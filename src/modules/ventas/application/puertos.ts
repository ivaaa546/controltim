import type { Cuenta } from "../domain/cuenta";
import type { MetodoPago, Venta } from "../domain/venta";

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
  /** `false` si el cliente no existe en el negocio. */
  existeCliente(clienteId: string): Promise<boolean>;
  /** Guarda la venta, sus pagos y la salida de inventario. */
  guardarVenta(venta: Venta, claveIdempotencia: string): Promise<VentaRegistrada>;
};

export type UnidadDeTrabajo = <T>(trabajo: (repos: Repositorios) => Promise<T>) => Promise<T>;

export type AbonoRegistrado = { ventaId: string; metodo: MetodoPago; monto: number };

/** Operaciones para cobrar una venta al crédito, dentro de una misma transacción. */
export type RepositoriosDeCobro = {
  /** Bloquea la venta hasta terminar la transacción. `null` si no existe en el negocio. */
  bloquearVenta(ventaId: string): Promise<(Cuenta & { miembroId: string }) | null>;
  buscarAbonoPorClave(clave: string): Promise<AbonoRegistrado | null>;
  guardarAbono(abono: AbonoRegistrado & { claveIdempotencia: string }): Promise<void>;
};

export type UnidadDeCobro = <T>(
  trabajo: (repos: RepositoriosDeCobro) => Promise<T>,
) => Promise<T>;
