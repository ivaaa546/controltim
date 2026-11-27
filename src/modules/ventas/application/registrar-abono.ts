import { z } from "zod";
import { aCentavos } from "../../../shared/decimal";
import { aplicarAbono, calcularSaldo } from "../domain/cuenta";
import { ReglaDeVenta } from "../domain/venta";
import type { UnidadDeCobro } from "./puertos";

export const nuevoAbono = z.object({
  claveIdempotencia: z.uuid(),
  ventaId: z.uuid(),
  metodo: z.enum(["efectivo", "tarjeta", "transferencia"]),
  /** Acepta coma decimal, habitual al escribir en el celular. */
  monto: z
    .string()
    .trim()
    .transform((texto) => texto.replace(",", "."))
    .pipe(z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, "Escribe un monto con hasta 2 decimales")),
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
    await repos.guardarAbono({
      ventaId: datos.ventaId,
      metodo: datos.metodo,
      monto,
      claveIdempotencia: datos.claveIdempotencia,
    });
    return { saldo };
  });
}
