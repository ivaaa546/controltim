import { z } from "zod";

/** El nombre del negocio: se ve en el menú y en los comprobantes. */
export const nombreDeNegocio = z
  .string()
  .trim()
  .min(2, "Escribe el nombre del negocio")
  .max(80, "El nombre del negocio es demasiado largo");
