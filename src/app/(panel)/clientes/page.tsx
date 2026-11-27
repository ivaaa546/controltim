import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import {
  LIMITE_DE_CLIENTES,
  listarClientes,
} from "@/modules/clientes/infrastructure/repositorio";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";

export const metadata: Metadata = { title: "Clientes · ControlTim" };

async function Clientes({ searchParams }: Pick<PageProps<"/clientes">, "searchParams">) {
  const { negocioId } = await exigirMiembro();
  const parametros = await searchParams;
  const busqueda = typeof parametros.q === "string" ? parametros.q.slice(0, 120) : "";

  const filas = await listarClientes(negocioId, busqueda);
  const lista = filas.slice(0, LIMITE_DE_CLIENTES);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-medium">Clientes</h1>
      {/* La clave reinicia el campo cuando cambia la búsqueda desde un enlace. */}
      <Form key={busqueda} action="/clientes" className="flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={busqueda}
          placeholder="Nombre, identificación o teléfono"
          aria-label="Buscar clientes"
          className="h-12 min-w-0 flex-1 rounded-lg border border-foreground/25 bg-transparent px-3 text-base"
        />
        <button className="h-12 rounded-lg bg-foreground px-4 font-medium text-background">
          Buscar
        </button>
      </Form>

      <Link
        href="/clientes/nuevo"
        className="flex h-12 items-center justify-center rounded-lg border border-foreground/25 px-4 font-medium sm:self-start"
      >
        Nuevo cliente
      </Link>

      {lista.length === 0 ? (
        <p className="text-sm opacity-70">
          {busqueda ? "No hay clientes que coincidan." : "Aún no hay clientes."}
        </p>
      ) : (
        <ul className="divide-y divide-foreground/15">
          {lista.map((c) => (
            <li key={c.id}>
              <Link href={`/clientes/${c.id}`} className="block py-3 hover:bg-foreground/5">
                <span className="block font-medium break-words">{c.nombre}</span>
                <span className="block text-sm break-words opacity-70">
                  {[c.identificacionFiscal, c.telefono].filter(Boolean).join(" · ") ||
                    "Sin más datos"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {filas.length > LIMITE_DE_CLIENTES && (
        <p className="text-sm opacity-70">
          Se muestran los primeros {LIMITE_DE_CLIENTES}. Usa el buscador para encontrar otros.
        </p>
      )}
    </div>
  );
}

export default function PaginaClientes({ searchParams }: PageProps<"/clientes">) {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <Clientes searchParams={searchParams} />
    </Suspense>
  );
}
