import { z } from "zod";
import { clave } from "./altas";

const restablecimiento = z.object({ miembroId: z.uuid(), clave });

export type Claves = {
  /** Cambia la contraseña de un vendedor del negocio y cierra sus sesiones. */
  restablecerDeVendedor(negocioId: string, miembroId: string, clave: string): Promise<void>;
};

/**
 * El administrador pone una contraseña nueva a un vendedor. `negocioId` es el de
 * su sesión; la propia se cambia en "Mi cuenta", con la actual.
 */
export async function restablecerClave(negocioId: string, entrada: unknown, claves: Claves) {
  const datos = restablecimiento.parse(entrada);
  await claves.restablecerDeVendedor(negocioId, datos.miembroId, datos.clave);
}
