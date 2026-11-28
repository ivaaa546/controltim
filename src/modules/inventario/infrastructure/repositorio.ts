import "server-only";
import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { conNegocio, type Transaccion } from "../../../shared/db/negocio";
import { aMilesimas, deMilesimas } from "../../../shared/decimal";
import type { RepositorioDeImportacion } from "../application/importar-productos";
import type { DatosDeProducto, ProductoNuevo } from "../application/productos";
import type { UnidadDeInventario } from "../application/registrar-movimiento";
import { ReglaDeInventario } from "../domain/movimiento";
import { categorias, movimientosInventario, productos } from "./schema";

export const LIMITE_DE_LISTA = 100;

const suma = sql<string>`coalesce(sum(${movimientosInventario.cantidad}), 0)`;

export type Filtros = { busqueda?: string; soloBajos?: boolean; incluirInactivos?: boolean };

/** Lista para cualquier usuario del negocio: a propósito no incluye el costo. */
export function listarProductos(negocioId: string, filtros: Filtros = {}) {
  const texto = filtros.busqueda?.trim();
  // % y _ se escapan para buscarlos como texto.
  const patron = `%${texto?.replace(/[\\%_]/g, "\\$&")}%`;

  return conNegocio(negocioId, (tx) =>
    tx
      .select({
        id: productos.id,
        codigo: productos.codigo,
        codigoBarras: productos.codigoBarras,
        nombre: productos.nombre,
        categoria: categorias.nombre,
        unidad: productos.unidad,
        precio: productos.precio,
        stockMinimo: productos.stockMinimo,
        activo: productos.activo,
        existencias: suma,
      })
      .from(productos)
      .leftJoin(categorias, eq(categorias.id, productos.categoriaId))
      .leftJoin(movimientosInventario, eq(movimientosInventario.productoId, productos.id))
      .where(
        and(
          eq(productos.negocioId, negocioId),
          filtros.incluirInactivos ? undefined : eq(productos.activo, true),
          texto
            ? or(
                ilike(productos.nombre, patron),
                ilike(productos.codigo, patron),
                eq(productos.codigoBarras, texto),
              )
            : undefined,
        ),
      )
      .groupBy(productos.id, categorias.nombre)
      .having(filtros.soloBajos ? sql`${suma} <= ${productos.stockMinimo}` : undefined)
      // La coincidencia exacta de código va primero, para que no quede fuera del límite.
      .orderBy(
        ...(texto
          ? [
              desc(
                sql`(lower(${productos.codigo}) = lower(${texto}) or coalesce(${productos.codigoBarras} = ${texto}, false))`,
              ),
            ]
          : []),
        asc(productos.nombre),
        asc(productos.id),
      )
      .limit(LIMITE_DE_LISTA + 1),
  );
}

export function listarCategorias(negocioId: string) {
  return conNegocio(negocioId, (tx) =>
    tx
      .select({ nombre: categorias.nombre })
      .from(categorias)
      .where(eq(categorias.negocioId, negocioId))
      .orderBy(asc(categorias.nombre)),
  );
}

/** Ficha completa, con costo e historial. Solo para administradores. */
export function obtenerProducto(negocioId: string, productoId: string) {
  return conNegocio(negocioId, async (tx) => {
    const [fila] = await tx
      .select({ producto: productos, categoria: categorias.nombre })
      .from(productos)
      .leftJoin(categorias, eq(categorias.id, productos.categoriaId))
      .where(and(eq(productos.negocioId, negocioId), eq(productos.id, productoId)));
    if (!fila) return null;

    const historial = await tx
      .select({
        id: movimientosInventario.id,
        tipo: movimientosInventario.tipo,
        cantidad: movimientosInventario.cantidad,
        nota: movimientosInventario.nota,
        creadoEn: movimientosInventario.creadoEn,
      })
      .from(movimientosInventario)
      .where(eq(movimientosInventario.productoId, productoId))
      .orderBy(desc(movimientosInventario.creadoEn), desc(movimientosInventario.id))
      .limit(20);

    return {
      ...fila.producto,
      categoria: fila.categoria,
      existencias: await sumarExistencias(tx, productoId),
      historial,
    };
  });
}

async function sumarExistencias(tx: Transaccion, productoId: string) {
  const [{ total }] = await tx
    .select({ total: suma })
    .from(movimientosInventario)
    .where(eq(movimientosInventario.productoId, productoId));
  return total;
}

/** Busca la categoría por nombre y la crea si no existe. */
async function idDeCategoria(tx: Transaccion, negocioId: string, nombre: string | null) {
  if (!nombre) return null;

  await tx.insert(categorias).values({ negocioId, nombre }).onConflictDoNothing();
  const [categoria] = await tx
    .select({ id: categorias.id })
    .from(categorias)
    .where(and(eq(categorias.negocioId, negocioId), eq(categorias.nombre, nombre)));
  return categoria.id;
}

/** Traduce los códigos repetidos a un mensaje para el usuario. */
function traducirDuplicado(error: unknown): never {
  const causa = (error as { cause?: { code?: string; constraint?: string } }).cause;
  if (causa?.code === "23505") {
    if (causa.constraint === "productos_negocio_id_codigo_unique") {
      throw new ReglaDeInventario("Ya existe un producto con ese código");
    }
    if (causa.constraint === "productos_negocio_id_codigo_barras_unique") {
      throw new ReglaDeInventario("Ya existe un producto con ese código de barras");
    }
  }
  throw error;
}

export async function crearProducto(negocioId: string, datos: ProductoNuevo) {
  const { categoria, existenciasIniciales, ...campos } = datos;

  await conNegocio(negocioId, async (tx) => {
    const categoriaId = await idDeCategoria(tx, negocioId, categoria);
    const [{ id }] = await tx
      .insert(productos)
      .values({ ...campos, negocioId, categoriaId })
      .returning({ id: productos.id });

    if (aMilesimas(existenciasIniciales) > 0) {
      await tx.insert(movimientosInventario).values({
        negocioId,
        productoId: id,
        tipo: "entrada",
        cantidad: existenciasIniciales,
        nota: "Existencias iniciales",
      });
    }
  }).catch(traducirDuplicado);
}

/** `negocioId` sale de la sesión. */
export function importacion(negocioId: string): RepositorioDeImportacion {
  return {
    crearLosNuevos: (nuevos) =>
      conNegocio(negocioId, async (tx) => {
        const categorias = new Map<string, string | null>();
        for (const { categoria } of nuevos) {
          if (categoria && !categorias.has(categoria)) {
            categorias.set(categoria, await idDeCategoria(tx, negocioId, categoria));
          }
        }

        // Un código o un código de barras ya usado se salta sin modificar nada.
        const creados = await tx
          .insert(productos)
          .values(
            nuevos.map((nuevo) => ({
              negocioId,
              categoriaId: nuevo.categoria ? categorias.get(nuevo.categoria) : null,
              codigo: nuevo.codigo,
              codigoBarras: nuevo.codigoBarras,
              nombre: nuevo.nombre,
              unidad: nuevo.unidad,
              costo: nuevo.costo,
              precio: nuevo.precio,
              stockMinimo: nuevo.stockMinimo,
            })),
          )
          .onConflictDoNothing()
          .returning({ id: productos.id, codigo: productos.codigo });

        const porCodigo = new Map(nuevos.map((nuevo) => [nuevo.codigo, nuevo]));
        const entradas = creados.flatMap(({ id, codigo }) => {
          const cantidad = porCodigo.get(codigo)!.existenciasIniciales;
          return aMilesimas(cantidad) > 0
            ? [
                {
                  negocioId,
                  productoId: id,
                  tipo: "entrada" as const,
                  cantidad,
                  nota: "Importado desde Excel",
                },
              ]
            : [];
        });
        if (entradas.length > 0) await tx.insert(movimientosInventario).values(entradas);

        return creados.map((creado) => creado.codigo);
      }),
  };
}

export async function actualizarProducto(
  negocioId: string,
  productoId: string,
  datos: DatosDeProducto & { activo: boolean },
) {
  const { categoria, ...campos } = datos;

  await conNegocio(negocioId, async (tx) => {
    const categoriaId = await idDeCategoria(tx, negocioId, categoria);
    const cambiados = await tx
      .update(productos)
      .set({ ...campos, categoriaId })
      .where(and(eq(productos.negocioId, negocioId), eq(productos.id, productoId)))
      .returning({ id: productos.id });
    if (cambiados.length === 0) throw new ReglaDeInventario("No se encontró el producto");
  }).catch(traducirDuplicado);
}

export function unidadDeInventario(negocioId: string): UnidadDeInventario {
  return (trabajo) =>
    conNegocio(negocioId, (tx) =>
      trabajo({
        async bloquearExistencias(productoId) {
          // El mismo bloqueo que usa la venta: no se pisan entre sí.
          const [producto] = await tx
            .select({ id: productos.id })
            .from(productos)
            .where(and(eq(productos.negocioId, negocioId), eq(productos.id, productoId)))
            .for("update");
          if (!producto) return null;
          return aMilesimas(await sumarExistencias(tx, productoId));
        },

        async guardar({ cantidad, ...movimiento }) {
          await tx
            .insert(movimientosInventario)
            .values({ ...movimiento, negocioId, cantidad: deMilesimas(cantidad) });
        },
      }),
    );
}
