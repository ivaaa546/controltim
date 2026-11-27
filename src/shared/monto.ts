import { z } from "zod";

/** Un monto escrito por la persona. Acepta coma decimal, habitual en el celular. */
export const montoEscrito = z
  .string()
  .trim()
  .transform((texto) => texto.replace(",", "."))
  .pipe(z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, "Escribe un monto con hasta 2 decimales"));
