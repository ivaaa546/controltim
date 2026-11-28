import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { columnas } from "@/modules/inventario/domain/importacion";
import { Importador } from "@/modules/inventario/ui/importador";
import { exigirAdmin } from "@/modules/usuarios/infrastructure/sesion";

export const metadata: Metadata = { title: "Importar productos · ControlTim" };

async function Formulario() {
  const { negocioId } = await exigirAdmin();
  // La clave descarta el archivo leído si cambia el negocio de la sesión.
  return <Importador key={negocioId} />;
}

export default function PaginaImportar() {
  const obligatorias = columnas.filter((c) => c.obligatoria).map((c) => c.titulo);
  const opcionales = columnas.filter((c) => !c.obligatoria).map((c) => c.titulo);

  return (
    <div className="flex flex-col gap-4">
      <Link href="/productos" className="text-sm underline">
        ← Productos
      </Link>
      <h1 className="font-medium">Importar productos</h1>
      <div className="flex flex-col gap-1 text-sm">
        <p>
          La primera fila de la hoja lleva los títulos. Obligatorios: {obligatorias.join(", ")}.
          Opcionales: {opcionales.join(", ")}.
        </p>
        <p className="opacity-70">
          Solo se crean productos nuevos: los que ya existen no se modifican.
        </p>
        <a href="/plantilla-productos.xlsx" download className="self-start py-2 underline">
          Descargar plantilla
        </a>
      </div>
      <Suspense fallback={<p>Cargando…</p>}>
        <Formulario />
      </Suspense>
    </div>
  );
}
