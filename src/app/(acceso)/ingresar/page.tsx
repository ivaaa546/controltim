import type { Metadata } from "next";
import Link from "next/link";
import { FormularioIngreso } from "@/modules/usuarios/ui/formulario-ingreso";

export const metadata: Metadata = { title: "Ingresar · ControlTim" };

export default function PaginaIngresar() {
  return (
    <>
      <h1 className="text-lg font-medium">Ingresar</h1>
      <FormularioIngreso />
      <p className="text-center text-sm">
        ¿Negocio nuevo?{" "}
        <Link href="/registro" className="font-medium underline">
          Crea tu cuenta
        </Link>
      </p>
    </>
  );
}
