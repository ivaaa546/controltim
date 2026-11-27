import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { listarCategorias } from "@/modules/inventario/infrastructure/repositorio";
import { accionCrearProducto } from "@/modules/inventario/ui/acciones";
import { FormularioProducto } from "@/modules/inventario/ui/formulario-producto";
import { exigirAdmin } from "@/modules/usuarios/infrastructure/sesion";

export const metadata: Metadata = { title: "Nuevo producto · ControlTim" };

async function Nuevo() {
  const { negocioId } = await exigirAdmin();
  const categorias = await listarCategorias(negocioId);

  return (
    <FormularioProducto
      accion={accionCrearProducto}
      categorias={categorias.map((c) => c.nombre)}
    />
  );
}

export default function PaginaNuevoProducto() {
  return (
    <div className="flex flex-col gap-4">
      <Link href="/productos" className="text-sm underline">
        ← Productos
      </Link>
      <h1 className="font-medium">Nuevo producto</h1>
      <Suspense fallback={<p>Cargando…</p>}>
        <Nuevo />
      </Suspense>
    </div>
  );
}
