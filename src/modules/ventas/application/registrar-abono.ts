import { z } from "zod";
import { aCentavos } from "../../../shared/decimal";
import { montoEscrito } from "../../../shared/monto";
import { aplicarAbono, calcularSaldo } from "../domain/cuenta";
import { CAJA_CERRADA, ReglaDeVenta } from "../domain/venta";
import type { UnidadDeCobro } from "./puertos";

export const nuevoAbono = z.object({
  claveIdempotencia: z.uuid(),
  ventaId: z.uuid(),
  metodo: z.enum(["efectivo", "tarjeta", "transferencia"]),
  monto: montoEscrito,
});

export type NuevoAbono = z.input<typeof nuevoAbono>;

/** Quien cobra, tomado de la sesión. Un vendedor solo cobra sus propias ventas. */
export type Cobrador = { miembroId: string; rol: "admin" | "vendedor" };

export async function registrarAbono(
  entrada: NuevoAbono,
  cobrador: Cobrador,
  unidadDeCobro: UnidadDeCobro,
): Promise<{ saldo: number }> {
  const datos = nuevoAbono.parse(entrada);
  const monto = aCentavos(datos.monto);

  return unidadDeCobro(async (repos) => {
    // Primero el bloqueo: dos abonos simultáneos no pueden pasar del saldo.
    const venta = await repos.bloquearVenta(datos.ventaId);
    if (!venta || (cobrador.rol !== "admin" && venta.miembroId !== cobrador.miembroId)) {
      throw new ReglaDeVenta("No se encontró la venta");
    }

    const anterior = await repos.buscarAbonoPorClave(datos.claveIdempotencia);
    if (anterior) {
      const esElMismo =
        anterior.ventaId === datos.ventaId &&
        anterior.monto === monto &&
        anterior.metodo === datos.metodo;
      if (!esElMismo) {
        throw new ReglaDeVenta("Ese abono ya se registró con otros datos. Recarga la página.");
      }
      if (anterior.anulado) {
        throw new ReglaDeVenta("Ese abono ya se había registrado y después se anuló.");
      }
      return { saldo: calcularSaldo(venta) };
    }

    const saldo = aplicarAbono(venta, monto);
    const turnoId = datos.metodo === "efectivo" ? await repos.bloquearCaja() : null;
    if (datos.metodo === "efectivo" && !turnoId) throw new ReglaDeVenta(CAJA_CERRADA);

    await repos.guardarAbono({
      turnoId,
      ventaId: datos.ventaId,
      metodo: datos.metodo,
      monto,
      claveIdempotencia: datos.claveIdempotencia,
    });
    return { saldo };
  });
}
