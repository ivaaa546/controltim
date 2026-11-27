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

export const metadata: Metadata = { title: "Usuarios · ControlTim" };

async function Usuarios() {
  const { negocioId } = await exigirAdmin();
  const [lista, tope] = await Promise.all([
    listarMiembros(negocioId),
    obtenerTope(negocioId),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Nuevo vendedor</h2>
        <FormularioVendedor />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Usuarios del negocio</h2>
        <ul className="divide-y divide-foreground/15">
          {lista.map((m) => (
            <li key={m.id} className="flex flex-col gap-1 py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{m.nombre}</p>
                  <p className="truncate text-sm opacity-70">{m.correo}</p>
                  <p className="text-sm opacity-70">
                    {m.rol === "admin" ? "Administrador" : "Vendedor"}
                    {!m.activo && " · Desactivado"}
                  </p>
                </div>
                {m.rol === "vendedor" && (
                  <form action={accionCambiarEstado.bind(null, m.id, !m.activo)}>
                    <button className="h-11 rounded-lg border border-foreground/25 px-4 text-sm font-medium">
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

      <section className="flex flex-col gap-3 border-t border-foreground/15 pt-4">
        <h2 className="font-medium">Descuentos de los vendedores</h2>
        <FormularioTope key={negocioId} tope={verPorcentaje(tope)} />
      </section>
    </div>
  );
}

export default function PaginaUsuarios() {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <Usuarios />
    </Suspense>
  );
}
