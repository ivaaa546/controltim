import { z } from "zod";
import type { FilaImportada } from "../domain/importacion";
import { productoNuevo, type ProductoNuevo } from "./productos";

export const LOTE_MAXIMO = 500;

export type Problema = { fila: number; motivo: string };

export type FilaValida = { fila: number; producto: ProductoNuevo };

/**
 * Valida cada fila con las mismas reglas que el formulario y descarta las que
 * repiten un código dentro del archivo. La usan la vista previa y el servidor.
 */
export function revisarFilas(filas: FilaImportada[]) {
  const validas: FilaValida[] = [];
  const problemas: Problema[] = [];
  const codigos = new Set<string>();
  const barras = new Set<string>();

  for (const { fila, datos } of filas) {
    const revisado = productoNuevo.safeParse(datos);
    if (!revisado.success) {
      problemas.push({ fila, motivo: revisado.error.issues[0].message });
      continue;
    }
    const { codigo, codigoBarras } = revisado.data;
    if (codigos.has(codigo)) {
      problemas.push({ fila, motivo: `El código ${codigo} está repetido en el archivo` });
    } else if (codigoBarras && barras.has(codigoBarras)) {
      problemas.push({ fila, motivo: "El código de barras está repetido en el archivo" });
    } else {
      codigos.add(codigo);
      if (codigoBarras) barras.add(codigoBarras);
      validas.push({ fila, producto: revisado.data });
    }
  }
  return { validas, problemas };
}

const texto = z.string().max(300, "Hay una celda con demasiado texto");

const lote = z
  .array(
    z.object({
      fila: z.number().int().positive(),
      datos: z.object({
        codigo: texto,
        codigoBarras: texto,
        nombre: texto,
        categoria: texto,
        unidad: texto,
        costo: texto,
        precio: texto,
        stockMinimo: texto,
        existenciasIniciales: texto,
      }),
    }),
  )
  .min(1)
  .max(LOTE_MAXIMO);

export type RepositorioDeImportacion = {
  /**
   * Crea en una transacción los productos cuyo código y código de barras no
   * existan, con sus existencias. Devuelve los códigos creados.
   */
  crearLosNuevos(productos: ProductoNuevo[]): Promise<string[]>;
};

/**
 * Importa un lote. Los productos que ya existen no se modifican, así que
 * reintentar no duplica ni cambia nada. Solo para administradores.
 */
export async function importarProductos(entrada: unknown, repositorio: RepositorioDeImportacion) {
  const { validas, problemas } = revisarFilas(lote.parse(entrada));
  if (validas.length === 0) return { creados: 0, problemas };

  const creados = new Set(await repositorio.crearLosNuevos(validas.map((v) => v.producto)));
  for (const { fila, producto } of validas) {
    if (!creados.has(producto.codigo)) {
      problemas.push({ fila, motivo: "Ya existe un producto con ese código o código de barras" });
    }
  }
  return { creados: creados.size, problemas: problemas.sort((a, b) => a.fila - b.fila) };
}
