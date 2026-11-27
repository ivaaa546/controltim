import { z } from "zod";
import { aCentavos } from "../../../shared/decimal";
import { calcularDevolucion, saldoSinAbono } from "../domain/anulacion";
import { calcularSaldo, sumarVigentes } from "../domain/cuenta";
import { ReglaDeVenta } from "../domain/venta";
import type { UnidadDeAnulacion } from "./puertos";

const motivo = z
  .string()
  .trim()
  .min(1, "Escribe el motivo de la anulación")
  .max(200, "El motivo es demasiado largo");

export const anulacionDeVenta = z.object({
  ventaId: z.uuid(),
  motivo,
  /** Dinero que se avisó que había que devolver. Si cambió, la anulación se rechaza. */
  devolucionEsperada: z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, "Monto no válido"),
});

export const anulacionDeAbono = z.object({ ventaId: z.uuid(), abonoId: z.uuid(), motivo });

export type AnulacionDeVenta = z.input<typeof anulacionDeVenta>;
export type AnulacionDeAbono = z.input<typeof anulacionDeAbono>;

/**
 * Anula la venta, devuelve sus existencias y anula sus cobros. Reintentar sobre
 * una venta ya anulada no hace nada. Solo para administradores.
 */
export async function anularVenta(
  entrada: AnulacionDeVenta,
  unidadDeAnulacion: UnidadDeAnulacion,
): Promise<void> {
  const datos = anulacionDeVenta.parse(entrada);

  await unidadDeAnulacion(async (repos) => {
    // Primero el bloqueo, el mismo del abono: no entra dinero mientras se anula.
    const venta = await repos.bloquearVenta(datos.ventaId);
    if (!venta) throw new ReglaDeVenta("No se encontró la venta");
    if (venta.estado === "anulada") return;

    const devolucion = calcularDevolucion(venta.cobros);
    if (devolucion.monto !== aCentavos(datos.devolucionEsperada)) {
      throw new ReglaDeVenta("Cambiaron los cobros de la venta. Revisa cuánto hay que devolver.");
    }

    await repos.marcarAnulada(datos.ventaId, datos.motivo);
    await repos.anularCobros(devolucion.cobroIds, { motivo: datos.motivo, porVenta: true });
    await repos.devolverExistencias(datos.ventaId, `Venta #${venta.numero}: ${datos.motivo}`);
  });
}

/**
 * Anula un abono: su monto vuelve a deberse. Reintentar sobre un abono ya
 * anulado no hace nada. Solo para administradores.
 */
export async function anularAbono(
  entrada: AnulacionDeAbono,
  unidadDeAnulacion: UnidadDeAnulacion,
): Promise<{ saldo: number }> {
  const datos = anulacionDeAbono.parse(entrada);

  return unidadDeAnulacion(async (repos) => {
    const venta = await repos.bloquearVenta(datos.ventaId);
    if (!venta) throw new ReglaDeVenta("No se encontró la venta");

    const abono = venta.cobros.find((cobro) => cobro.id === datos.abonoId);
    if (!abono) throw new ReglaDeVenta("No se encontró el abono");

    const cuenta = { ...venta, pagado: sumarVigentes(venta.cobros) };
    if (abono.anulado) return { saldo: calcularSaldo(cuenta) };

    const saldo = saldoSinAbono(cuenta, abono);
    await repos.anularCobros([abono.id], { motivo: datos.motivo, porVenta: false });
    return { saldo };
  });
}
