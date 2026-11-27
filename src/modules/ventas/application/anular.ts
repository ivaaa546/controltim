import { z } from "zod";
import { aCentavos, deCentavos } from "../../../shared/decimal";
import { alcanzaElEfectivo } from "../../caja/domain/caja";
import { calcularDevolucion, saldoSinAbono, saleDeLaCaja } from "../domain/anulacion";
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

export const anulacionDeAbono = z.object({
  ventaId: z.uuid(),
  abonoId: z.uuid(),
  motivo,
  /** Solo cuenta si el abono es en efectivo y de un turno que ya no está abierto. */
  entregaEfectivo: z.boolean().optional(),
});

export type AnulacionDeVenta = z.input<typeof anulacionDeVenta>;
export type AnulacionDeAbono = z.input<typeof anulacionDeAbono>;

/** El turno del que sale `monto`, comprobando que esté abierto y que alcance. */
function sacarDeLaCaja(caja: { id: string; efectivo: number } | null, monto: number): string {
  if (!caja) throw new ReglaDeVenta("La caja está cerrada. Ábrela para devolver el efectivo.");
  if (!alcanzaElEfectivo(caja.efectivo, monto)) {
    throw new ReglaDeVenta(
      `No hay ${deCentavos(monto)} en efectivo en la caja. Registra antes una entrada.`,
    );
  }
  return caja.id;
}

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

    const turnoId =
      devolucion.efectivo > 0
        ? sacarDeLaCaja(await repos.bloquearCaja(), devolucion.efectivo)
        : null;

    await repos.marcarAnulada(datos.ventaId, datos.motivo);
    await repos.anularCobros(
      devolucion.cobros.map(({ id, metodo }) => ({
        id,
        turnoId: metodo === "efectivo" ? turnoId : null,
      })),
      { motivo: datos.motivo, porVenta: true },
    );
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
    const caja = abono.metodo === "efectivo" ? await repos.bloquearCaja() : null;
    const turnoId = saleDeLaCaja(abono, caja?.id ?? null, datos.entregaEfectivo)
      ? sacarDeLaCaja(caja, abono.monto)
      : null;

    await repos.anularCobros([{ id: abono.id, turnoId }], {
      motivo: datos.motivo,
      porVenta: false,
    });
    return { saldo };
  });
}
