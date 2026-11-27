"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirAdmin, exigirMiembro } from "../../usuarios/infrastructure/sesion";
import {
  anularAbono,
  anularVenta,
  type AnulacionDeAbono,
  type AnulacionDeVenta,
} from "../application/anular";
import type { VentaRegistrada } from "../application/puertos";
import { registrarAbono, type NuevoAbono } from "../application/registrar-abono";
import { registrarVenta, type NuevaVenta } from "../application/registrar-venta";
import { configurarTope } from "../application/tope";
import { ReglaDeVenta } from "../domain/venta";
import { topes } from "../infrastructure/topes";
import { unidadDeAnulacion } from "../infrastructure/unidad-de-anulacion";
import { unidadDeCobro } from "../infrastructure/unidad-de-cobro";
import { unidadDeTrabajoVentas } from "../infrastructure/unidad-de-trabajo";

export type Cobro =
  | { venta: VentaRegistrada }
  /** `incierto`: no se sabe si se guardó; reintentar con la misma clave no duplica. */
  | { error: string; incierto?: boolean };

/** Lo que se muestra cambia con cada venta, abono o anulación. */
function actualizar(...rutas: string[]) {
  for (const ruta of rutas) revalidatePath(ruta, "layout");
}

export async function accionCobrar(entrada: NuevaVenta): Promise<Cobro> {
  const { negocioId, miembroId, rol } = await exigirMiembro();

  let venta: VentaRegistrada;
  try {
    venta = await registrarVenta(entrada, { rol }, unidadDeTrabajoVentas(negocioId, miembroId));
  } catch (error) {
    if (error instanceof z.ZodError) return { error: error.issues[0].message };
    if (error instanceof ReglaDeVenta) {
      // La caja o las existencias en pantalla pueden estar atrasadas.
      actualizar("/ventas");
      return { error: error.message };
    }
    console.error(error);
    return { error: "No se pudo confirmar el cobro.", incierto: true };
  }

  actualizar("/ventas", "/productos", "/clientes", "/cobros", "/caja");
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

  actualizar("/ventas", "/clientes", "/cobros", "/caja");
  return abono;
}

/** Vacío si quedó anulado, ahora o en un intento anterior: reintentar no duplica. */
export type Anulacion = { error?: string };

async function anulando(trabajo: () => Promise<unknown>): Promise<Anulacion> {
  const rutas = ["/ventas", "/productos", "/clientes", "/cobros", "/caja"];
  try {
    await trabajo();
  } catch (error) {
    if (error instanceof z.ZodError) return { error: error.issues[0].message };
    if (error instanceof ReglaDeVenta) {
      // Los cobros en pantalla pueden estar atrasados.
      actualizar(...rutas);
      return { error: error.message };
    }
    console.error(error);
    return { error: "No se pudo confirmar la anulación. Reintenta: no se duplica." };
  }

  actualizar(...rutas);
  return {};
}

export async function accionAnularVenta(entrada: AnulacionDeVenta): Promise<Anulacion> {
  const { negocioId, miembroId } = await exigirAdmin();
  return anulando(() => anularVenta(entrada, unidadDeAnulacion(negocioId, miembroId)));
}

export async function accionAnularAbono(entrada: AnulacionDeAbono): Promise<Anulacion> {
  const { negocioId, miembroId } = await exigirAdmin();
  return anulando(() => anularAbono(entrada, unidadDeAnulacion(negocioId, miembroId)));
}

export type ResultadoDeTope = { error?: string; correcto?: boolean; valor?: string };

export async function accionConfigurarTope(
  _: ResultadoDeTope,
  formulario: FormData,
): Promise<ResultadoDeTope> {
  const { negocioId } = await exigirAdmin();
  const valor = String(formulario.get("tope") ?? "");
  try {
    await configurarTope(valor, topes(negocioId));
  } catch (error) {
    if (error instanceof z.ZodError) return { error: error.issues[0].message, valor };
    if (error instanceof ReglaDeVenta) return { error: error.message, valor };
    console.error(error);
    return { error: "No se pudo guardar. Inténtalo de nuevo.", valor };
  }
  // La pantalla de venta muestra el máximo.
  actualizar("/usuarios", "/ventas");
  return { correcto: true, valor };
}
