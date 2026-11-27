"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirMiembro } from "../../usuarios/infrastructure/sesion";
import type { VentaRegistrada } from "../application/puertos";
import { registrarVenta, type NuevaVenta } from "../application/registrar-venta";
import { ReglaDeVenta } from "../domain/venta";
import { unidadDeTrabajoVentas } from "../infrastructure/unidad-de-trabajo";

export type Cobro =
  | { venta: VentaRegistrada }
  /** `incierto`: no se sabe si se guardó; reintentar con la misma clave no duplica. */
  | { error: string; incierto?: boolean };

export async function accionCobrar(entrada: NuevaVenta): Promise<Cobro> {
  const { negocioId, miembroId } = await exigirMiembro();

  let venta: VentaRegistrada;
  try {
    venta = await registrarVenta(entrada, unidadDeTrabajoVentas(negocioId, miembroId));
  } catch (error) {
    if (error instanceof z.ZodError) return { error: error.issues[0].message };
    if (error instanceof ReglaDeVenta) return { error: error.message };
    console.error(error);
    return { error: "No se pudo confirmar el cobro.", incierto: true };
  }

  revalidatePath("/ventas", "layout");
  revalidatePath("/productos", "layout");
  return { venta };
}
