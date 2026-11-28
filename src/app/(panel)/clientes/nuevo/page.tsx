import type { Metadata } from "next";
import { Suspense } from "react";
import { accionCrearCliente } from "@/modules/clientes/ui/acciones";
import { FormularioCliente } from "@/modules/clientes/ui/formulario-cliente";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { tarjeta } from "@/shared/ui/estilos";
import { Cargando, Encabezado } from "@/shared/ui/pagina";

export const metadata: Metadata = { title: "Nuevo cliente · ControlTim" };

async function Nuevo() {
  await exigirMiembro();
  return <FormularioCliente accion={accionCrearCliente} />;
}

export default function PaginaNuevoCliente() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Encabezado titulo="Nuevo cliente" volver={{ href: "/clientes", texto: "Clientes" }} />
      <div className={`${tarjeta} p-4`}>
        <Suspense fallback={<Cargando />}>
          <Nuevo />
        </Suspense>
      </div>
    </div>
  );
}
