import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { FormularioRecuperar } from "@/modules/usuarios/ui/formulario-recuperar";
import { correoActivado } from "@/shared/correo/enviar";
import { enlace } from "@/shared/ui/estilos";

export const metadata: Metadata = { title: "Recuperar contraseña · ControlTim" };

async function Recuperar() {
  await connection();
  if (!correoActivado()) {
    return (
      <p className="text-center text-sm">
        La recuperación por correo no está activada. Si eres vendedor, pide una contraseña nueva
        al administrador.
      </p>
    );
  }
  return <FormularioRecuperar />;
}

export default function PaginaRecuperar() {
  return (
    <>
      <h1 className="text-lg font-medium">Recuperar contraseña</h1>
      <Suspense fallback={<p>Cargando…</p>}>
        <Recuperar />
      </Suspense>
      <p className="text-center text-sm">
        <Link href="/ingresar" className={enlace}>
          Volver a ingresar
        </Link>
      </p>
    </>
  );
}
