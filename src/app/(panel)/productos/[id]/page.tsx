import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { listarCategorias, obtenerProducto } from "@/modules/inventario/infrastructure/repositorio";
import {
  accionActualizarProducto,
  accionRegistrarMovimiento,
} from "@/modules/inventario/ui/acciones";
import { verCantidad } from "@/modules/inventario/ui/formato";
import { FormularioMovimiento } from "@/modules/inventario/ui/formulario-movimiento";
import { FormularioProducto } from "@/modules/inventario/ui/formulario-producto";
import { exigirAdmin } from "@/modules/usuarios/infrastructure/sesion";
import { verFecha } from "@/shared/ui/fecha";

export const metadata: Metadata = { title: "Producto · ControlTim" };

const nombreDeTipo = {
  entrada: "Entrada",
  venta: "Venta",
  ajuste: "Ajuste",
  anulacion: "Anulación",
};

async function Producto({ params }: Pick<PageProps<"/productos/[id]">, "params">) {
  const { negocioId } = await exigirAdmin();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();

  const [producto, categorias] = await Promise.all([
    obtenerProducto(negocioId, id.data),
    listarCategorias(negocioId),
  ]);
  if (!producto) notFound();

  return (
    // La clave evita que un formulario conserve datos de otro producto.
    <div key={producto.id} className="flex flex-col gap-8">
      <header>
        <h1 className="text-lg font-medium break-words">{producto.nombre}</h1>
        <p className="text-sm opacity-70">
          Existencias: {verCantidad(producto.existencias)} {producto.unidad}
        </p>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Mover existencias</h2>
        <FormularioMovimiento accion={accionRegistrarMovimiento.bind(null, producto.id)} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Últimos movimientos</h2>
        {producto.historial.length === 0 ? (
          <p className="text-sm opacity-70">Sin movimientos.</p>
        ) : (
          <ul className="divide-y divide-foreground/15">
            {producto.historial.map((m) => (
              <li key={m.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{nombreDeTipo[m.tipo]}</p>
                  <p className="break-words opacity-70">
                    {[verFecha(m.creadoEn), m.nota].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <p className="shrink-0 font-medium tabular-nums">
                  {m.cantidad.startsWith("-") ? "" : "+"}
                  {verCantidad(m.cantidad)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Datos del producto</h2>
        <FormularioProducto
          accion={accionActualizarProducto.bind(null, producto.id)}
          categorias={categorias.map((c) => c.nombre)}
          producto={{
            nombre: producto.nombre,
            codigo: producto.codigo,
            codigoBarras: producto.codigoBarras ?? "",
            categoria: producto.categoria ?? "",
            unidad: producto.unidad,
            costo: producto.costo,
            precio: producto.precio,
            stockMinimo: verCantidad(producto.stockMinimo),
            activo: producto.activo ? "si" : "no",
          }}
        />
      </section>
    </div>
  );
}

export default function PaginaProducto({ params }: PageProps<"/productos/[id]">) {
  return (
    <div className="flex flex-col gap-4">
      <Link href="/productos" className="text-sm underline">
        ← Productos
      </Link>
      <Suspense fallback={<p>Cargando…</p>}>
        <Producto params={params} />
      </Suspense>
    </div>
  );
}
