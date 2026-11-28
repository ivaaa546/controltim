import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import {
  LIMITE_DE_CLIENTES,
  listarClientes,
} from "@/modules/clientes/infrastructure/repositorio";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { botonPrimario, campo, lista as estiloDeLista } from "@/shared/ui/estilos";
import { Cargando, Encabezado, SinDatos } from "@/shared/ui/pagina";

export const metadata: Metadata = { title: "Clientes · ControlTim" };

async function Clientes({ searchParams }: Pick<PageProps<"/clientes">, "searchParams">) {
  const { negocioId } = await exigirMiembro();
  const parametros = await searchParams;
  const busqueda = typeof parametros.q === "string" ? parametros.q.slice(0, 120) : "";

  const filas = await listarClientes(negocioId, busqueda);
  const lista = filas.slice(0, LIMITE_DE_CLIENTES);

  return (
    <div className="flex flex-col gap-4">
      <Encabezado titulo="Clientes">
        <Link href="/clientes/nuevo" className={botonPrimario}>
          + Nuevo cliente
        </Link>
      </Encabezado>
      {/* La clave reinicia el campo cuando cambia la búsqueda desde un enlace. */}
      <Form key={busqueda} action="/clientes" className="flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={busqueda}
          placeholder="Nombre, identificación o teléfono"
          aria-label="Buscar clientes"
          className={campo}
        />
        <button className={botonPrimario}>
          Buscar
        </button>
      </Form>

      {lista.length === 0 ? (
        <SinDatos>
          {busqueda ? "No hay clientes que coincidan." : "Aún no hay clientes."}
        </SinDatos>
      ) : (
        <ul className={estiloDeLista}>
          {lista.map((c) => (
            <li key={c.id}>
              <Link href={`/clientes/${c.id}`} className="block px-4 py-3 hover:bg-resalte">
                <span className="block font-medium break-words">{c.nombre}</span>
                <span className="block text-sm break-words text-apagado">
                  {[c.identificacionFiscal, c.telefono].filter(Boolean).join(" · ") ||
                    "Sin más datos"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {filas.length > LIMITE_DE_CLIENTES && (
        <p className="text-sm text-apagado">
          Se muestran los primeros {LIMITE_DE_CLIENTES}. Usa el buscador para encontrar otros.
        </p>
      )}
    </div>
  );
}

export default function PaginaClientes({ searchParams }: PageProps<"/clientes">) {
  return (
    <Suspense fallback={<Cargando />}>
      <Clientes searchParams={searchParams} />
    </Suspense>
  );
}
