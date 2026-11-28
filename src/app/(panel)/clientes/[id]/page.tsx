import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { obtenerCliente } from "@/modules/clientes/infrastructure/repositorio";
import { accionActualizarCliente } from "@/modules/clientes/ui/acciones";
import { FormularioCliente } from "@/modules/clientes/ui/formulario-cliente";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { listarPendientes } from "@/modules/ventas/infrastructure/consultas";
import { deCentavos } from "@/shared/decimal";
import { verDia } from "@/shared/ui/fecha";
import { subtitulo, tarjeta } from "@/shared/ui/estilos";
import { Cargando, Encabezado } from "@/shared/ui/pagina";

export const metadata: Metadata = { title: "Cliente · ControlTim" };

async function Cliente({ params }: Pick<PageProps<"/clientes/[id]">, "params">) {
  const quien = await exigirMiembro();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();

  const [cliente, pendientes] = await Promise.all([
    obtenerCliente(quien.negocioId, id.data),
    listarPendientes(quien, id.data),
  ]);
  if (!cliente) notFound();

  const esAdmin = quien.rol === "admin";
  const deuda = pendientes.reduce((suma, venta) => suma + venta.saldo, 0);

  return (
    // La clave evita que un formulario conserve datos de otro cliente.
    <div key={cliente.id} className="flex flex-col gap-4">
      <header>
        <h2 className="text-xl font-semibold break-words">{cliente.nombre}</h2>
        <p className="text-sm break-words text-apagado">
          {[cliente.identificacionFiscal, cliente.telefono].filter(Boolean).join(" · ")}
        </p>
      </header>

      <section className={`${tarjeta} flex flex-col gap-2 p-4`}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className={subtitulo}>{esAdmin ? "Debe" : "Debe de mis ventas"}</h2>
          <p className="text-3xl font-bold tabular-nums">{deCentavos(deuda)}</p>
        </div>
        {pendientes.length === 0 ? (
          <p className="text-sm text-apagado">Sin cuentas pendientes.</p>
        ) : (
          <ul className="divide-y divide-linea border-t border-linea">
            {pendientes.map((v) => (
              <li key={v.ventaId}>
                <Link
                  href={`/ventas/${v.ventaId}`}
                  className="flex items-center justify-between gap-3 py-3 hover:bg-resalte"
                >
                  <span className="min-w-0">
                    <span className="block font-medium">Venta #{v.numero}</span>
                    <span className="block text-sm text-apagado">
                      {verDia(v.creadoEn)} · Total {v.total}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-medium tabular-nums">{deCentavos(v.saldo)}</span>
                    <span className="block text-sm font-semibold text-enlace">Abonar</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {esAdmin && (
        <section className={`${tarjeta} flex flex-col gap-3 p-4`}>
          <h2 className={subtitulo}>Datos del cliente</h2>
          <FormularioCliente
            accion={accionActualizarCliente.bind(null, cliente.id)}
            cliente={{
              nombre: cliente.nombre,
              identificacionFiscal: cliente.identificacionFiscal ?? "",
              telefono: cliente.telefono ?? "",
            }}
          />
        </section>
      )}
    </div>
  );
}

export default function PaginaCliente({ params }: PageProps<"/clientes/[id]">) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Encabezado titulo="Cliente" volver={{ href: "/clientes", texto: "Clientes" }} />
      <Suspense fallback={<Cargando />}>
        <Cliente params={params} />
      </Suspense>
    </div>
  );
}
