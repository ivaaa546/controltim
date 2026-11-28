import type { Metadata } from "next";
import { Suspense } from "react";
import { listarCategorias } from "@/modules/inventario/infrastructure/repositorio";
import { accionCrearProducto } from "@/modules/inventario/ui/acciones";
import { FormularioProducto } from "@/modules/inventario/ui/formulario-producto";
import { exigirAdmin } from "@/modules/usuarios/infrastructure/sesion";
import { tarjeta } from "@/shared/ui/estilos";
import { Cargando, Encabezado } from "@/shared/ui/pagina";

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
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Encabezado titulo="Nuevo producto" volver={{ href: "/productos", texto: "Productos" }} />
      <div className={`${tarjeta} p-4`}>
        <Suspense fallback={<Cargando />}>
          <Nuevo />
        </Suspense>
      </div>
    </div>
  );
}
