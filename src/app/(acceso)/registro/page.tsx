import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { registroAbierto } from "@/modules/usuarios/infrastructure/registro";
import { FormularioRegistro } from "@/modules/usuarios/ui/formulario-registro";
import { enlace } from "@/shared/ui/estilos";

export const metadata: Metadata = { title: "Crear cuenta · ControlTim" };

async function Registro() {
  // Se decide en cada visita: el ajuste puede cambiar sin volver a compilar.
  await connection();
  if (!registroAbierto()) {
    return <p className="text-center text-sm">El registro de negocios está cerrado.</p>;
  }
  return <FormularioRegistro />;
}

export default function PaginaRegistro() {
  return (
    <>
      <h1 className="text-lg font-medium">Registra tu negocio</h1>
      <Suspense fallback={<p>Cargando…</p>}>
        <Registro />
      </Suspense>
      <p className="text-center text-sm">
        ¿Ya tienes cuenta?{" "}
        <Link href="/ingresar" className={enlace}>
          Ingresa
        </Link>
      </p>
    </>
  );
}
