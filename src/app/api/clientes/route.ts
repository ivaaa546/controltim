import { type NextRequest } from "next/server";
import { listarClientes } from "@/modules/clientes/infrastructure/repositorio";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";

const MAXIMO = 8;

/** Búsqueda de clientes de la pantalla de venta. */
export async function GET(peticion: NextRequest) {
  const { negocioId } = await exigirMiembro();
  const busqueda = peticion.nextUrl.searchParams.get("q")?.slice(0, 120) ?? "";
  const filas = await listarClientes(negocioId, busqueda);

  return Response.json(filas.slice(0, MAXIMO), { headers: { "Cache-Control": "no-store" } });
}
