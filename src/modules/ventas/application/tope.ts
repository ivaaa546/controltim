import { z } from "zod";
import { aCentavos } from "../../../shared/decimal";
import { ReglaDeVenta } from "../domain/venta";

const porcentaje = z
  .string()
  .trim()
  .transform((texto) => texto.replace(",", "."))
  .pipe(z.string().regex(/^\d{1,3}(\.\d{1,2})?$/, "Escribe un porcentaje de 0 a 100"));

export type Topes = {
  /** Guarda el máximo de los vendedores, en centésimas de porcentaje. */
  guardar(tope: number): Promise<void>;
};

/** Cambia cuánto pueden descontar los vendedores. Solo para administradores. */
export async function configurarTope(entrada: unknown, topes: Topes) {
  const tope = aCentavos(porcentaje.parse(entrada));
  if (tope > 10000) throw new ReglaDeVenta("Escribe un porcentaje de 0 a 100");
  await topes.guardar(tope);
}
