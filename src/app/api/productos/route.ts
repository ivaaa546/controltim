import { type NextRequest } from "next/server";
import { listarProductos } from "@/modules/inventario/infrastructure/repositorio";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";

const MAXIMO = 20;

/** Búsqueda de la pantalla de venta. No incluye costos. */
export async function GET(peticion: NextRequest) {
  const { negocioId } = await exigirMiembro();
  const busqueda = peticion.nextUrl.searchParams.get("q")?.slice(0, 120) ?? "";
  const filas = await listarProductos(negocioId, { busqueda });

  return Response.json(
    filas.slice(0, MAXIMO).map((p) => ({
      id: p.id,
      codigo: p.codigo,
      codigoBarras: p.codigoBarras,
      nombre: p.nombre,
      unidad: p.unidad,
      precio: p.precio,
      existencias: p.existencias,
      stockMinimo: p.stockMinimo,
    })),
    { headers: { "Cache-Control": "no-store" } },
  );
}
