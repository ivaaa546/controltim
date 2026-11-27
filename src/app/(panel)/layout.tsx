import Link from "next/link";
import { Suspense } from "react";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { BotonSalir } from "@/modules/usuarios/ui/boton-salir";

async function Encabezado() {
  const { negocio, nombre, rol } = await exigirMiembro();

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xl font-semibold">{negocio}</p>
          <p className="truncate text-sm opacity-70">
            {nombre} · {rol === "admin" ? "Administrador" : "Vendedor"}
          </p>
          <Link href="/cuenta" className="text-sm underline">
            Mi cuenta
          </Link>
        </div>
        <BotonSalir />
      </div>
      <nav className="flex flex-wrap gap-x-4 text-sm font-medium">
        <Link href="/" className="py-2 underline-offset-4 hover:underline">
          Inicio
        </Link>
        <Link href="/ventas/nueva" className="py-2 underline-offset-4 hover:underline">
          Vender
        </Link>
        <Link href="/ventas" className="py-2 underline-offset-4 hover:underline">
          Ventas
        </Link>
        <Link href="/caja" className="py-2 underline-offset-4 hover:underline">
          Caja
        </Link>
        <Link href="/productos" className="py-2 underline-offset-4 hover:underline">
          Productos
        </Link>
        <Link href="/clientes" className="py-2 underline-offset-4 hover:underline">
          Clientes
        </Link>
        <Link href="/cobros" className="py-2 underline-offset-4 hover:underline">
          Por cobrar
        </Link>
        {rol === "admin" && (
          <>
            <Link href="/reportes" className="py-2 underline-offset-4 hover:underline">
              Reportes
            </Link>
            <Link href="/usuarios" className="py-2 underline-offset-4 hover:underline">
              Usuarios
            </Link>
          </>
        )}
      </nav>
    </>
  );
}

export default function LayoutDelPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-8">
      <header className="flex min-h-24 flex-col gap-2 border-b border-foreground/15 print:hidden">
        <Suspense fallback={<p className="text-sm opacity-70">Cargando…</p>}>
          <Encabezado />
        </Suspense>
      </header>
      <main>{children}</main>
    </div>
  );
}
