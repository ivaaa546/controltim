import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { FormularioClave } from "@/modules/usuarios/ui/formulario-clave";
import { FormularioCorreo } from "@/modules/usuarios/ui/formulario-correo";
import { subtitulo, tarjeta } from "@/shared/ui/estilos";
import { Cargando, Encabezado } from "@/shared/ui/pagina";

export const metadata: Metadata = { title: "Mi cuenta · ControlTim" };

/** Resultado de abrir el enlace que confirma un correo nuevo. */
async function AvisoDeCorreo({ searchParams }: Pick<PageProps<"/cuenta">, "searchParams">) {
  const { correo, error } = await searchParams;
  if (correo !== "confirmado") return null;

  return (
    <p role="status" className="text-center text-sm">
      {error ? "Ese enlace no sirve o venció. Pide el cambio de nuevo." : "Correo cambiado."}
    </p>
  );
}

async function Cuenta() {
  const { usuarioId, nombre, correo } = await exigirMiembro();

  return (
    // La clave descarta lo escrito si cambia la persona de la sesión.
    <div key={usuarioId} className="mx-auto flex max-w-md flex-col gap-4">
      <Encabezado titulo={nombre} detalle={correo} />
      <section className={`${tarjeta} flex flex-col gap-4 p-4`}>
        <h2 className={subtitulo}>Cambiar contraseña</h2>
        <FormularioClave key={correo} correo={correo} />
      </section>
      <section className={`${tarjeta} flex flex-col gap-4 p-4`}>
        <h2 className={subtitulo}>Cambiar correo</h2>
        <FormularioCorreo />
      </section>
    </div>
  );
}

export default function PaginaCuenta({ searchParams }: PageProps<"/cuenta">) {
  return (
    <>
      <Suspense fallback={null}>
        <AvisoDeCorreo searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<Cargando />}>
        <Cuenta />
      </Suspense>
    </>
  );
}
