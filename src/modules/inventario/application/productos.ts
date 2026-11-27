import { z } from "zod";

/** Acepta coma decimal, habitual al escribir en el celular. */
const numero = (decimales: number, enteros: number, mensaje: string) =>
  z
    .string()
    .trim()
    .transform((texto) => texto.replace(",", "."))
    .pipe(z.string().regex(new RegExp(`^\\d{1,${enteros}}(\\.\\d{1,${decimales}})?$`), mensaje));

const dinero = (campo: string) =>
  numero(2, 10, `${campo}: escribe un monto con hasta 2 decimales`);

export const cantidad = (campo: string) =>
  numero(3, 9, `${campo}: escribe una cantidad con hasta 3 decimales`);

const opcional = (maximo: number) =>
  z
    .string()
    .trim()
    .max(maximo, "El texto es demasiado largo")
    .transform((texto) => texto || null);

/** Campos que se pueden crear y editar. Las existencias solo cambian con movimientos. */
export const datosDeProducto = z.object({
  codigo: z.string().trim().min(1, "Escribe el código").max(40, "El código es demasiado largo"),
  codigoBarras: opcional(64),
  nombre: z.string().trim().min(2, "Escribe el nombre").max(120, "El nombre es demasiado largo"),
  categoria: opcional(60),
  unidad: z.string().trim().min(1, "Escribe la unidad").max(20, "La unidad es demasiado larga"),
  costo: dinero("Costo"),
  precio: dinero("Precio"),
  stockMinimo: cantidad("Mínimo"),
});

export const productoNuevo = datosDeProducto.extend({
  existenciasIniciales: z
    .string()
    .trim()
    .transform((texto) => texto || "0")
    .pipe(cantidad("Existencias iniciales")),
});

export type DatosDeProducto = z.output<typeof datosDeProducto>;
export type ProductoNuevo = z.output<typeof productoNuevo>;
