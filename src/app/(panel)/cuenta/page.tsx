import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { FormularioClave } from "@/modules/usuarios/ui/formulario-clave";

export const metadata: Metadata = { title: "Mi cuenta · ControlTim" };

async function Cuenta() {
  const { nombre, correo } = await exigirMiembro();

  return (
    // La clave descarta lo escrito si cambia la persona de la sesión.
    <div key={correo} className="mx-auto flex max-w-sm flex-col gap-4">
      <header>
        <h1 className="font-medium break-words">{nombre}</h1>
        <p className="text-sm break-words opacity-70">{correo}</p>
      </header>
      <h2 className="font-medium">Cambiar contraseña</h2>
      <FormularioClave correo={correo} />
    </div>
  );
}

export default function PaginaCuenta() {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <Cuenta />
    </Suspense>
  );
}
