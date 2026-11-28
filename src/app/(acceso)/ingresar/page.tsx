import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { registroAbierto } from "@/modules/usuarios/infrastructure/registro";
import { FormularioIngreso } from "@/modules/usuarios/ui/formulario-ingreso";
import { correoActivado } from "@/shared/correo/enviar";
import { enlace } from "@/shared/ui/estilos";

export const metadata: Metadata = { title: "Ingresar · ControlTim" };

/** Resultado de abrir el enlace de confirmación. */
async function AvisoDeConfirmacion({
  searchParams,
}: Pick<PageProps<"/ingresar">, "searchParams">) {
  const { verificado, error } = await searchParams;
  if (verificado === undefined) return null;

  return (
    <p role="status" className="text-center text-sm">
      {error
        ? "Ese enlace no sirve o venció. Ingresa y te enviaremos otro."
        : "Correo confirmado. Ya puedes ingresar."}
    </p>
  );
}

/** Enlaces que dependen de la configuración: se deciden en cada visita. */
async function Enlaces() {
  await connection();

  return (
    <div className="flex flex-col gap-3 text-center text-sm">
      {correoActivado() && (
        <Link href="/recuperar" className={enlace}>
          ¿Olvidaste tu contraseña?
        </Link>
      )}
      {registroAbierto() && (
        <p>
          ¿Negocio nuevo?{" "}
          <Link href="/registro" className={enlace}>
            Crea tu cuenta
          </Link>
        </p>
      )}
    </div>
  );
}

export default function PaginaIngresar({ searchParams }: PageProps<"/ingresar">) {
  return (
    <>
      <h1 className="text-lg font-medium">Ingresar</h1>
      <Suspense fallback={null}>
        <AvisoDeConfirmacion searchParams={searchParams} />
      </Suspense>
      <FormularioIngreso />
      <Suspense fallback={null}>
        <Enlaces />
      </Suspense>
    </>
  );
}
