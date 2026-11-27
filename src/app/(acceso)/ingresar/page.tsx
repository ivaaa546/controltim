import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { registroAbierto } from "@/modules/usuarios/infrastructure/registro";
import { FormularioIngreso } from "@/modules/usuarios/ui/formulario-ingreso";

export const metadata: Metadata = { title: "Ingresar · ControlTim" };

async function EnlaceDeRegistro() {
  await connection();
  if (!registroAbierto()) return null;

  return (
    <p className="text-center text-sm">
      ¿Negocio nuevo?{" "}
      <Link href="/registro" className="font-medium underline">
        Crea tu cuenta
      </Link>
    </p>
  );
}

export default function PaginaIngresar() {
  return (
    <>
      <h1 className="text-lg font-medium">Ingresar</h1>
      <FormularioIngreso />
      <Suspense fallback={null}>
        <EnlaceDeRegistro />
      </Suspense>
    </>
  );
}
