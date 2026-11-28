import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { nivelDeExistencias } from "@/modules/inventario/domain/movimiento";
import { LIMITE_DE_LISTA, listarProductos } from "@/modules/inventario/infrastructure/repositorio";
import { verCantidad } from "@/modules/inventario/ui/formato";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { aMilesimas } from "@/shared/decimal";
import { botonPrimario, botonSecundario, campo, tarjeta } from "@/shared/ui/estilos";
import { Cargando, Encabezado, Insignia, SinDatos } from "@/shared/ui/pagina";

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

  // En pantallas anchas las filas se leen como una tabla.
  // Las clases van completas: Tailwind no las encuentra si se arman por partes.
  const columnas = esAdmin
    ? "lg:grid-cols-[minmax(0,1fr)_7rem_8rem_10rem_6rem_3.5rem]"
    : "lg:grid-cols-[minmax(0,1fr)_7rem_8rem_10rem_6rem]";
  const filtro =
    "flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-borde bg-superficie px-3 text-sm font-semibold has-checked:border-elegido-borde has-checked:bg-elegido";

  return (
    <div className="flex flex-col gap-4">
      <Encabezado titulo="Productos">
        {esAdmin && (
          <>
            <Link href="/productos/importar" className={botonSecundario}>
              Importar Excel
            </Link>
            <Link href="/productos/nuevo" className={botonPrimario}>
              + Nuevo producto
            </Link>
          </>
        )}
      </Encabezado>

      {/* La clave reinicia los campos cuando cambia la búsqueda desde un enlace. */}
      <Form
        key={`${busqueda}|${soloBajos}|${inactivos}`}
        action="/productos"
        className="flex flex-wrap gap-2"
      >
        <div className="flex min-w-0 flex-[1_1_18rem] gap-2">
          <input
            type="search"
            name="q"
            defaultValue={busqueda}
            placeholder="Nombre o código"
            aria-label="Buscar productos"
            className={campo}
          />
          <button className={botonPrimario}>Buscar</button>
        </div>
        <label className={filtro}>
          <input type="checkbox" name="bajos" value="1" defaultChecked={soloBajos} />
          Solo por agotarse
        </label>
        {esAdmin && (
          <label className={filtro}>
            <input type="checkbox" name="inactivos" value="1" defaultChecked={inactivos} />
            Incluir no disponibles
          </label>
        )}
      </Form>

      {lista.length === 0 ? (
        <SinDatos>
          {busqueda || soloBajos ? "No hay productos que coincidan." : "Aún no hay productos."}
        </SinDatos>
      ) : (
        <div className={`${tarjeta} overflow-hidden`}>
          <div
            aria-hidden="true"
            className={`hidden gap-3 border-b border-linea px-4 py-3 text-xs font-semibold text-apagado lg:grid ${columnas}`}
          >
            <span>Producto</span>
            <span>Código</span>
            <span>Categoría</span>
            <span>Existencias</span>
            <span className="text-right">Precio</span>
            {esAdmin && <span />}
          </div>
          <ul className="divide-y divide-linea">
            {lista.map((p) => {
              const nivel = nivelDeExistencias(
                aMilesimas(p.existencias),
                aMilesimas(p.stockMinimo),
              );
              const cantidad = `${verCantidad(p.existencias)} ${p.unidad}`;
              const existencias =
                nivel === "agotado" ? (
                  <Insignia tono="error">Agotado</Insignia>
                ) : nivel === "bajo" ? (
                  <Insignia tono="aviso">{cantidad} · bajo</Insignia>
                ) : (
                  <span className="text-sm tabular-nums">{cantidad}</span>
                );
              const contenido = (
                <div
                  className={`grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2 ${columnas}`}
                >
                  <div className="min-w-0">
                    <p className="font-medium break-words">{p.nombre}</p>
                    <p className="truncate text-sm text-apagado lg:hidden">
                      {[p.codigo, p.categoria].filter(Boolean).join(" · ")}
                    </p>
                    {!p.activo && <Insignia tono="neutro">No disponible</Insignia>}
                  </div>
                  <span className="hidden truncate font-mono text-sm text-apagado lg:block">
                    {p.codigo}
                  </span>
                  <span className="hidden truncate text-sm text-apagado lg:block">
                    {p.categoria ?? "—"}
                  </span>
                  <span className="hidden lg:block">{existencias}</span>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums">{p.precio}</p>
                    <p className="lg:hidden">{existencias}</p>
                  </div>
                  {esAdmin && (
                    <span className="hidden text-right text-sm font-semibold text-enlace lg:block">
                      Editar
                    </span>
                  )}
                </div>
              );
              return (
                <li key={p.id}>
                  {esAdmin ? (
                    <Link href={`/productos/${p.id}`} className="block hover:bg-resalte">
                      {contenido}
                    </Link>
                  ) : (
                    contenido
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {filas.length > LIMITE_DE_LISTA && (
        <p className="text-sm text-apagado">
          Se muestran los primeros {LIMITE_DE_LISTA}. Usa el buscador para encontrar otros.
        </p>
      )}
    </div>
  );
}

export default function PaginaProductos({ searchParams }: PageProps<"/productos">) {
  return (
    <Suspense fallback={<Cargando />}>
      <Productos searchParams={searchParams} />
    </Suspense>
  );
}
