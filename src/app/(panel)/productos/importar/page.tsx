import type { Metadata } from "next";
import { Suspense } from "react";
import { columnas } from "@/modules/inventario/domain/importacion";
import { Importador } from "@/modules/inventario/ui/importador";
import { exigirAdmin } from "@/modules/usuarios/infrastructure/sesion";
import { enlace, tarjeta } from "@/shared/ui/estilos";
import { Cargando, Encabezado } from "@/shared/ui/pagina";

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
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Encabezado titulo="Importar productos" volver={{ href: "/productos", texto: "Productos" }} />
      <div className={`${tarjeta} flex flex-col gap-1 p-4 text-sm`}>
        <p>
          La primera fila de la hoja lleva los títulos. Obligatorios: {obligatorias.join(", ")}.
          Opcionales: {opcionales.join(", ")}.
        </p>
        <p className="text-apagado">
          Solo se crean productos nuevos: los que ya existen no se modifican.
        </p>
        <a href="/plantilla-productos.xlsx" download className={`${enlace} self-start py-2`}>
          Descargar plantilla
        </a>
      </div>
      <div className={`${tarjeta} p-4`}>
        <Suspense fallback={<Cargando />}>
          <Formulario />
        </Suspense>
      </div>
    </div>
  );
}
