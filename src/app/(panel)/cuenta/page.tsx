import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioNombre } from "@/modules/negocios/ui/formulario-nombre";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { FormularioClave } from "@/modules/usuarios/ui/formulario-clave";
import { FormularioCorreo } from "@/modules/usuarios/ui/formulario-correo";
import { subtitulo, tarjeta } from "@/shared/ui/estilos";
import { Cargando, Encabezado } from "@/shared/ui/pagina";

export const metadata: Metadata = { title: "Mi cuenta · ControlTim" };

const seccion = `${tarjeta} flex flex-col gap-4 p-4`;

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
  const { usuarioId, nombre, correo, rol, negocioId, negocio } = await exigirMiembro();

  return (
    // La clave descarta lo escrito si cambia la persona de la sesión.
    <div key={usuarioId} className="mx-auto flex max-w-3xl flex-col gap-4">
      <Encabezado titulo={nombre} detalle={correo} />
      {rol === "admin" && (
        <section className={seccion}>
          <h2 className={subtitulo}>Datos del negocio</h2>
          <FormularioNombre key={negocioId} nombre={negocio} />
        </section>
      )}
      {/* En pantallas anchas, los dos datos de acceso van lado a lado. */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={seccion}>
          <h2 className={subtitulo}>Cambiar correo</h2>
          <FormularioCorreo />
        </section>
        <section className={seccion}>
          <h2 className={subtitulo}>Cambiar contraseña</h2>
          <FormularioClave key={correo} correo={correo} />
        </section>
      </div>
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
