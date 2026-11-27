import type { Metadata } from "next";
import Link from "next/link";
import { FormularioRegistro } from "@/modules/usuarios/ui/formulario-registro";

export const metadata: Metadata = { title: "Crear cuenta · ControlTim" };

export default function PaginaRegistro() {
  return (
    <>
      <h1 className="text-lg font-medium">Registra tu negocio</h1>
      <FormularioRegistro />
      <p className="text-center text-sm">
        ¿Ya tienes cuenta?{" "}
        <Link href="/ingresar" className="font-medium underline">
          Ingresa
        </Link>
      </p>
    </>
  );
}
