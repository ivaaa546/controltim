import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormularioNuevaClave } from "@/modules/usuarios/ui/formulario-nueva-clave";
import { enlace } from "@/shared/ui/estilos";

// El enlace lleva un código secreto: no debe viajar a otros sitios.
export const metadata: Metadata = {
  title: "Nueva contraseña · ControlTim",
  referrer: "no-referrer",
};

async function Restablecer({
  searchParams,
}: Pick<PageProps<"/restablecer">, "searchParams">) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !token) {
    return (
      <p role="alert" className="text-center text-sm">
        El enlace venció o ya se usó.{" "}
        <Link href="/recuperar" className={enlace}>
          Pide otro
        </Link>
      </p>
    );
  }
  // La clave descarta lo escrito si llega otro enlace.
  return <FormularioNuevaClave key={token} token={token} />;
}

export default function PaginaRestablecer({ searchParams }: PageProps<"/restablecer">) {
  return (
    <>
      <h1 className="text-lg font-medium">Elige una contraseña nueva</h1>
      <Suspense fallback={<p>Cargando…</p>}>
        <Restablecer searchParams={searchParams} />
      </Suspense>
    </>
  );
}
