import { z } from "zod";
import { aMilesimas } from "../../../shared/decimal";
import { calcularMovimiento, ReglaDeInventario } from "../domain/movimiento";
import { cantidad } from "./productos";

export const nuevoMovimiento = z
  .object({
    productoId: z.uuid(),
    tipo: z.enum(["entrada", "ajuste"]),
    cantidad: cantidad("Cantidad"),
    nota: z.string().trim().max(200, "La nota es demasiado larga"),
  })
  .refine((m) => m.tipo !== "ajuste" || m.nota.length > 0, {
    message: "Explica el motivo del ajuste",
  });

export type Movimiento = {
  productoId: string;
  tipo: "entrada" | "ajuste";
  /** Milésimas con signo. */
  cantidad: number;
  nota: string | null;
};

export type RepositorioDeMovimientos = {
  /** Bloquea el producto hasta terminar la transacción. `null` si no existe en el negocio. */
  bloquearExistencias(productoId: string): Promise<number | null>;
  guardar(movimiento: Movimiento): Promise<void>;
};

export type UnidadDeInventario = <T>(
  trabajo: (repo: RepositorioDeMovimientos) => Promise<T>,
) => Promise<T>;

export async function registrarMovimiento(entrada: unknown, unidad: UnidadDeInventario) {
  const datos = nuevoMovimiento.parse(entrada);

  await unidad(async (repo) => {
    const existencias = await repo.bloquearExistencias(datos.productoId);
    if (existencias === null) throw new ReglaDeInventario("No se encontró el producto");

    await repo.guardar({
      productoId: datos.productoId,
      tipo: datos.tipo,
      cantidad: calcularMovimiento(existencias, {
        tipo: datos.tipo,
        cantidad: aMilesimas(datos.cantidad),
      }),
      nota: datos.nota || null,
    });
  });
}
