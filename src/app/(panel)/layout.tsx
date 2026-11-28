import { Suspense } from "react";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { Menu } from "./menu";

async function MenuDelNegocio() {
  const { negocio, nombre, rol } = await exigirMiembro();
  return <Menu negocio={negocio} nombre={nombre} esAdmin={rol === "admin"} />;
}

export default function LayoutDelPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col md:flex-row print:block">
      {/* Mientras carga se reserva el sitio del menú, para que la pantalla no salte. */}
      <Suspense
        fallback={<div aria-hidden="true" className="hidden w-56 shrink-0 bg-nav md:block" />}
      >
        <MenuDelNegocio />
      </Suspense>
      <main className="min-w-0 flex-1 p-4 pb-[calc(var(--barra)+1rem)] md:p-6 print:p-0">
        <div className="mx-auto w-full max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
