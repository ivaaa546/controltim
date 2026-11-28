import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { nivelDeExistencias } from "@/modules/inventario/domain/movimiento";
import { LIMITE_DE_LISTA, listarProductos } from "@/modules/inventario/infrastructure/repositorio";
import { verCantidad } from "@/modules/inventario/ui/formato";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { aMilesimas } from "@/shared/decimal";

export const metadata: Metadata = { title: "Productos · ControlTim" };

async function Productos({ searchParams }: Pick<PageProps<"/productos">, "searchParams">) {
  const { negocioId, rol } = await exigirMiembro();
  const parametros = await searchParams;
  const esAdmin = rol === "admin";
  const busqueda = typeof parametros.q === "string" ? parametros.q.slice(0, 120) : "";
  const soloBajos = parametros.bajos === "1";
  const inactivos = esAdmin && parametros.inactivos === "1";

  const filas = await listarProductos(negocioId, {
    busqueda,
    soloBajos,
    incluirInactivos: inactivos,
  });
  const lista = filas.slice(0, LIMITE_DE_LISTA);

  return (
    <div className="flex flex-col gap-4">
      {/* La clave reinicia los campos cuando cambia la búsqueda desde un enlace. */}
      <Form
        key={`${busqueda}|${soloBajos}|${inactivos}`}
        action="/productos"
        className="flex flex-col gap-2"
      >
        <div className="flex gap-2">
          <input
            type="search"
            name="q"
            defaultValue={busqueda}
            placeholder="Nombre o código"
            aria-label="Buscar productos"
            className="h-12 min-w-0 flex-1 rounded-lg border border-foreground/25 bg-transparent px-3 text-base"
          />
          <button className="h-12 rounded-lg bg-foreground px-4 font-medium text-background">
            Buscar
          </button>
        </div>
        <div className="flex flex-wrap gap-x-4 text-sm">
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="bajos" value="1" defaultChecked={soloBajos} />
            Solo por agotarse
          </label>
          {esAdmin && (
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" name="inactivos" value="1" defaultChecked={inactivos} />
              Incluir no disponibles
            </label>
          )}
        </div>
      </Form>

      {esAdmin && (
        <div className="grid grid-cols-2 gap-2 sm:flex">
          {[
            ["/productos/nuevo", "Nuevo producto"],
            ["/productos/importar", "Importar Excel"],
          ].map(([ruta, nombre]) => (
            <Link
              key={ruta}
              href={ruta}
              className="flex h-12 items-center justify-center rounded-lg border border-foreground/25 px-4 font-medium"
            >
              {nombre}
            </Link>
          ))}
        </div>
      )}

      {lista.length === 0 ? (
        <p className="text-sm opacity-70">
          {busqueda || soloBajos ? "No hay productos que coincidan." : "Aún no hay productos."}
        </p>
      ) : (
        <ul className="divide-y divide-foreground/15">
          {lista.map((p) => {
            const nivel = nivelDeExistencias(aMilesimas(p.existencias), aMilesimas(p.stockMinimo));
            const fila = (
              <div className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium break-words">{p.nombre}</p>
                  <p className="truncate text-sm opacity-70">
                    {[p.codigo, p.categoria, !p.activo && "No disponible"]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-medium tabular-nums">{p.precio}</p>
                  <p
                    className={`text-sm tabular-nums ${
                      nivel === "normal" ? "opacity-70" : "text-amber-700 dark:text-amber-400"
                    }`}
                  >
                    {nivel === "agotado"
                      ? "Agotado"
                      : `${verCantidad(p.existencias)} ${p.unidad}${nivel === "bajo" ? " · Bajo" : ""}`}
                  </p>
                </div>
              </div>
            );
            return (
              <li key={p.id}>
                {esAdmin ? (
                  <Link href={`/productos/${p.id}`} className="block hover:bg-foreground/5">
                    {fila}
                  </Link>
                ) : (
                  fila
                )}
              </li>
            );
          })}
        </ul>
      )}

      {filas.length > LIMITE_DE_LISTA && (
        <p className="text-sm opacity-70">
          Se muestran los primeros {LIMITE_DE_LISTA}. Usa el buscador para encontrar otros.
        </p>
      )}
    </div>
  );
}

export default function PaginaProductos({ searchParams }: PageProps<"/productos">) {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <Productos searchParams={searchParams} />
    </Suspense>
  );
}
