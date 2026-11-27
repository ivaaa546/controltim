"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirMiembro } from "../../usuarios/infrastructure/sesion";
import {
  abrirCaja,
  cerrarCaja,
  registrarMovimientoDeCaja,
  type Apertura,
  type Cierre,
  type NuevoMovimientoDeCaja,
} from "../application/caja";
import type { UnidadDeCaja } from "../application/puertos";
import { ReglaDeCaja } from "../domain/caja";
import { unidadDeCaja } from "../infrastructure/unidad-de-caja";

/** `incierto`: no se sabe si se guardó; reintentar con los mismos datos no duplica. */
export type ResultadoDeCaja = { error?: string; incierto?: boolean };

// Cualquier usuario del negocio usa la caja; quién y en qué negocio salen de la sesión.
async function enLaCaja(
  trabajo: (unidad: UnidadDeCaja) => Promise<void>,
): Promise<ResultadoDeCaja> {
  const { negocioId, miembroId } = await exigirMiembro();
  // La pantalla de venta y los comprobantes muestran si la caja está abierta.
  const actualizar = () => {
    for (const ruta of ["/caja", "/ventas"]) revalidatePath(ruta, "layout");
  };

  try {
    await trabajo(unidadDeCaja(negocioId, miembroId));
  } catch (error) {
    if (error instanceof z.ZodError) return { error: error.issues[0].message };
    if (error instanceof ReglaDeCaja) {
      actualizar();
      return { error: error.message };
    }
    console.error(error);
    return { error: "No se pudo confirmar. Reintenta: no se duplica.", incierto: true };
  }

  actualizar();
  return {};
}

export async function accionAbrirCaja(entrada: Apertura) {
  return enLaCaja((unidad) => abrirCaja(entrada, unidad));
}

export async function accionMovimientoDeCaja(entrada: NuevoMovimientoDeCaja) {
  return enLaCaja((unidad) => registrarMovimientoDeCaja(entrada, unidad));
}

export async function accionCerrarCaja(entrada: Cierre) {
  return enLaCaja((unidad) => cerrarCaja(entrada, unidad));
}
