import type { Metadata } from "next";
import { Suspense } from "react";
import { listarMiembros } from "@/modules/usuarios/infrastructure/repositorio";
import { exigirAdmin } from "@/modules/usuarios/infrastructure/sesion";
import { accionCambiarEstado } from "@/modules/usuarios/ui/acciones";
import { verPorcentaje } from "@/modules/ventas/domain/descuento";
import { obtenerTope } from "@/modules/ventas/infrastructure/topes";
import { FormularioTope } from "@/modules/ventas/ui/formulario-tope";
import { RestablecerClave } from "@/modules/usuarios/ui/formulario-restablecer";
import { FormularioVendedor } from "@/modules/usuarios/ui/formulario-vendedor";
import { botonSecundario, subtitulo, tarjeta } from "@/shared/ui/estilos";
import { Cargando, Encabezado } from "@/shared/ui/pagina";

export const metadata: Metadata = { title: "Usuarios · ControlTim" };

async function Usuarios() {
  const { negocioId } = await exigirAdmin();
  const [lista, tope] = await Promise.all([
    listarMiembros(negocioId),
    obtenerTope(negocioId),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <Encabezado titulo="Usuarios" />
      <section className={`${tarjeta} flex flex-col gap-3 p-4`}>
        <h2 className={subtitulo}>Nuevo vendedor</h2>
        <FormularioVendedor />
      </section>

      <section className={`${tarjeta} flex flex-col gap-1 p-4`}>
        <h2 className={subtitulo}>Usuarios del negocio</h2>
        <ul className="divide-y divide-linea">
          {lista.map((m) => (
            <li key={m.id} className="flex flex-col gap-1 py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{m.nombre}</p>
                  <p className="truncate text-sm text-apagado">{m.correo}</p>
                  <p className="text-sm text-apagado">
                    {m.rol === "admin" ? "Administrador" : "Vendedor"}
                    {!m.activo && " · Desactivado"}
                  </p>
                </div>
                {m.rol === "vendedor" && (
                  <form action={accionCambiarEstado.bind(null, m.id, !m.activo)}>
                    <button className={`${botonSecundario} text-sm`}>
                      {m.activo ? "Desactivar" : "Activar"}
                    </button>
                  </form>
                )}
              </div>
              {m.rol === "vendedor" && <RestablecerClave miembroId={m.id} nombre={m.nombre} />}
            </li>
          ))}
        </ul>
      </section>

      <section className={`${tarjeta} flex flex-col gap-3 p-4`}>
        <h2 className={subtitulo}>Descuentos de los vendedores</h2>
        <FormularioTope key={negocioId} tope={verPorcentaje(tope)} />
      </section>
    </div>
  );
}

export default function PaginaUsuarios() {
  return (
    <Suspense fallback={<Cargando />}>
      <Usuarios />
    </Suspense>
  );
}
