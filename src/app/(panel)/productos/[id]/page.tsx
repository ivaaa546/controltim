import type { Metadata } from "next";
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
import { subtitulo, tarjeta } from "@/shared/ui/estilos";
import { Cargando, Encabezado } from "@/shared/ui/pagina";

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
    <div key={producto.id} className="flex flex-col gap-4">
      <header>
        <h2 className="text-xl font-semibold break-words">{producto.nombre}</h2>
        <p className="text-sm text-apagado">
          Existencias: {verCantidad(producto.existencias)} {producto.unidad}
        </p>
      </header>

      <section className={`${tarjeta} flex flex-col gap-3 p-4`}>
        <h2 className={subtitulo}>Mover existencias</h2>
        <FormularioMovimiento accion={accionRegistrarMovimiento.bind(null, producto.id)} />
      </section>

      <section className={`${tarjeta} flex flex-col gap-3 p-4`}>
        <h2 className={subtitulo}>Últimos movimientos</h2>
        {producto.historial.length === 0 ? (
          <p className="text-sm text-apagado">Sin movimientos.</p>
        ) : (
          <ul className="divide-y divide-linea">
            {producto.historial.map((m) => (
              <li key={m.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{nombreDeTipo[m.tipo]}</p>
                  <p className="break-words text-apagado">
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

      <section className={`${tarjeta} flex flex-col gap-3 p-4`}>
        <h2 className={subtitulo}>Datos del producto</h2>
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
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Encabezado titulo="Producto" volver={{ href: "/productos", texto: "Productos" }} />
      <Suspense fallback={<Cargando />}>
        <Producto params={params} />
      </Suspense>
    </div>
  );
}
