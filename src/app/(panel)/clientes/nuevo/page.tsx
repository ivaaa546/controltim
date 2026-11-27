import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { accionCrearCliente } from "@/modules/clientes/ui/acciones";
import { FormularioCliente } from "@/modules/clientes/ui/formulario-cliente";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";

export const metadata: Metadata = { title: "Nuevo cliente · ControlTim" };

async function Nuevo() {
  await exigirMiembro();
  return <FormularioCliente accion={accionCrearCliente} />;
}

export default function PaginaNuevoCliente() {
  return (
    <div className="flex flex-col gap-4">
      <Link href="/clientes" className="text-sm underline">
        ← Clientes
      </Link>
      <h1 className="font-medium">Nuevo cliente</h1>
      <Suspense fallback={<p>Cargando…</p>}>
        <Nuevo />
      </Suspense>
    </div>
  );
}
