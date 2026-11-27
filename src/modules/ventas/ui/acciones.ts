"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirMiembro } from "../../usuarios/infrastructure/sesion";
import type { VentaRegistrada } from "../application/puertos";
import { registrarAbono, type NuevoAbono } from "../application/registrar-abono";
import { registrarVenta, type NuevaVenta } from "../application/registrar-venta";
import { ReglaDeVenta } from "../domain/venta";
import { unidadDeCobro } from "../infrastructure/unidad-de-cobro";
import { unidadDeTrabajoVentas } from "../infrastructure/unidad-de-trabajo";

export type Cobro =
  | { venta: VentaRegistrada }
  /** `incierto`: no se sabe si se guardó; reintentar con la misma clave no duplica. */
  | { error: string; incierto?: boolean };

/** Lo que se muestra cambia con cada venta o abono. */
function actualizar(...rutas: string[]) {
  for (const ruta of rutas) revalidatePath(ruta, "layout");
}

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

  actualizar("/ventas", "/productos", "/clientes", "/cobros");
  return { venta };
}

export type Abono =
  | { saldo: number }
  /** `incierto`: no se sabe si se guardó; reintentar con la misma clave no duplica. */
  | { error: string; incierto?: boolean };

export async function accionAbonar(entrada: NuevoAbono): Promise<Abono> {
  const { negocioId, miembroId, rol } = await exigirMiembro();

  let abono: { saldo: number };
  try {
    abono = await registrarAbono(
      entrada,
      { miembroId, rol },
      unidadDeCobro(negocioId, miembroId),
    );
  } catch (error) {
    if (error instanceof z.ZodError) return { error: error.issues[0].message };
    if (error instanceof ReglaDeVenta) {
      // El saldo en pantalla puede estar atrasado.
      actualizar("/ventas", "/clientes", "/cobros");
      return { error: error.message };
    }
    console.error(error);
    return { error: "No se pudo confirmar el abono.", incierto: true };
  }

  actualizar("/ventas", "/clientes", "/cobros");
  return abono;
}
