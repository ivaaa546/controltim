import { z } from "zod";
import { aCentavos, aMilesimas } from "../../../shared/decimal";
import { calcularDescuento, exigirDentroDelTope } from "../domain/descuento";
import { CAJA_CERRADA, calcularTotal, crearVenta, ReglaDeVenta } from "../domain/venta";
import type { UnidadDeTrabajo, VentaRegistrada } from "./puertos";

const dinero = z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, "Monto no válido");
const cantidad = z.string().regex(/^\d{1,9}(\.\d{1,3})?$/, "Cantidad no válida");

export const nuevaVenta = z.object({
  claveIdempotencia: z.uuid(),
  clienteId: z.uuid().nullish(),
  /** Total que vio quien vende, ya con descuento. Si no coincide, la venta se rechaza. */
  totalEsperado: dinero.optional(),
  descuento: z
    .object({
      tipo: z.enum(["monto", "porcentaje"]),
      /** Dinero o porcentaje, con hasta 2 decimales. */
      valor: dinero,
      motivo: z.string().trim().max(200, "El motivo es demasiado largo").optional(),
    })
    .optional(),
  items: z.array(z.object({ productoId: z.uuid(), cantidad })).min(1).max(200),
  pagos: z
    .array(z.object({ metodo: z.enum(["efectivo", "tarjeta", "transferencia"]), monto: dinero }))
    .refine(
      (pagos) => new Set(pagos.map((pago) => pago.metodo)).size === pagos.length,
      "Cada forma de pago va una sola vez",
    ),
});

export type NuevaVenta = z.input<typeof nuevaVenta>;

/** Quien vende, tomado de la sesión. Los descuentos de un vendedor tienen tope. */
export type Vendedor = { rol: "admin" | "vendedor" };

export async function registrarVenta(
  entrada: NuevaVenta,
  vendedor: Vendedor,
  unidadDeTrabajo: UnidadDeTrabajo,
): Promise<VentaRegistrada> {
  const datos = nuevaVenta.parse(entrada);

  // Una fila por producto, para validar las existencias contra la cantidad total.
  const pedido = new Map<string, number>();
  for (const item of datos.items) {
    pedido.set(item.productoId, (pedido.get(item.productoId) ?? 0) + aMilesimas(item.cantidad));
  }

  const cobraEfectivo = datos.pagos.some((pago) => pago.metodo === "efectivo");

  return unidadDeTrabajo(async (repos) => {
    // Primero los bloqueos: así dos reintentos simultáneos no registran la venta dos veces.
    const caja = cobraEfectivo ? await repos.bloquearCaja() : null;
    const productos = await repos.bloquearProductos([...pedido.keys()]);

    const anterior = await repos.buscarVentaPorClave(datos.claveIdempotencia);
    if (anterior) return anterior;

    if (cobraEfectivo && !caja) throw new ReglaDeVenta(CAJA_CERRADA);

    if (datos.clienteId && !(await repos.existeCliente(datos.clienteId))) {
      throw new ReglaDeVenta("No se encontró el cliente");
    }

    const porId = new Map(productos.map((producto) => [producto.id, producto]));
    const items = [...pedido].map(([productoId, solicitado]) => {
      const producto = porId.get(productoId);
      if (!producto) throw new ReglaDeVenta("Producto no disponible");
      if (solicitado > producto.existencias) {
        throw new ReglaDeVenta(`No hay existencias suficientes de ${producto.nombre}`);
      }
      // El precio sale del catálogo, nunca de lo que envíe el navegador.
      return {
        productoId,
        cantidad: solicitado,
        precioUnitario: producto.precio,
        costoUnitario: producto.costo,
      };
    });

    const subtotal = calcularTotal(items);
    const descuento = datos.descuento
      ? calcularDescuento(subtotal, {
          tipo: datos.descuento.tipo,
          valor: aCentavos(datos.descuento.valor),
        })
      : 0;
    if (descuento > 0) {
      const tope = vendedor.rol === "admin" ? null : await repos.topeDeDescuento();
      exigirDentroDelTope(subtotal, descuento, tope);
    }

    if (datos.totalEsperado && aCentavos(datos.totalEsperado) !== subtotal - descuento) {
      throw new ReglaDeVenta("Cambió algún precio. Quita los productos y agrégalos de nuevo.");
    }

    const venta = crearVenta({
      items,
      descuento,
      motivoDescuento: datos.descuento?.motivo,
      pagos: datos.pagos.map((p) => ({ metodo: p.metodo, monto: aCentavos(p.monto) })),
      clienteId: datos.clienteId,
    });

    return repos.guardarVenta(venta, datos.claveIdempotencia, caja);
  });
}
