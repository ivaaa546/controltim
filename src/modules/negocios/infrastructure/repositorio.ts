import "server-only";
import { eq } from "drizzle-orm";
import { conNegocio } from "../../../shared/db/negocio";
import { negocios } from "./schema";

export async function cambiarNombre(negocioId: string, nombre: string) {
  await conNegocio(negocioId, (tx) =>
    tx.update(negocios).set({ nombre }).where(eq(negocios.id, negocioId)),
  );
}
