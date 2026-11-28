import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { FormularioClave } from "@/modules/usuarios/ui/formulario-clave";
import { subtitulo, tarjeta } from "@/shared/ui/estilos";
import { Cargando, Encabezado } from "@/shared/ui/pagina";

export const metadata: Metadata = { title: "Mi cuenta · ControlTim" };

async function Cuenta() {
  const { nombre, correo } = await exigirMiembro();

  return (
    // La clave descarta lo escrito si cambia la persona de la sesión.
    <div key={correo} className="mx-auto flex max-w-md flex-col gap-4">
      <Encabezado titulo={nombre} detalle={correo} />
      <section className={`${tarjeta} flex flex-col gap-4 p-4`}>
        <h2 className={subtitulo}>Cambiar contraseña</h2>
        <FormularioClave correo={correo} />
      </section>
    </div>
  );
}

export default function PaginaCuenta() {
  return (
    <Suspense fallback={<Cargando />}>
      <Cuenta />
    </Suspense>
  );
}
