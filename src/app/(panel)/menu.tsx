"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { BotonSalir } from "@/modules/usuarios/ui/boton-salir";
import { Icono, type Simbolo } from "@/shared/ui/simbolos";

type Enlace = { ruta: string; nombre: string; icono: Simbolo; soloAdmin?: boolean };

const enlaces: Enlace[] = [
  { ruta: "/", nombre: "Inicio", icono: "inicio" },
  { ruta: "/ventas/nueva", nombre: "Vender", icono: "vender" },
  { ruta: "/ventas", nombre: "Ventas", icono: "ventas" },
  { ruta: "/caja", nombre: "Caja", icono: "caja" },
  { ruta: "/productos", nombre: "Productos", icono: "productos" },
  { ruta: "/clientes", nombre: "Clientes", icono: "clientes" },
  { ruta: "/cobros", nombre: "Por cobrar", icono: "cobros" },
  { ruta: "/reportes", nombre: "Reportes", icono: "reportes", soloAdmin: true },
  { ruta: "/usuarios", nombre: "Usuarios", icono: "usuarios", soloAdmin: true },
];

/** En el celular, las primeras van en la barra inferior y el resto en "Más". */
const EN_LA_BARRA = 4;

/** "Vender" vive dentro de "Ventas", pero se marca solo. */
function esActual(ruta: string, actual: string) {
  if (ruta === "/") return actual === "/";
  if (ruta === "/ventas" && actual === "/ventas/nueva") return false;
  return actual === ruta || actual.startsWith(`${ruta}/`);
}

type Props = { negocio: string; nombre: string; esAdmin: boolean };

/** Menú lateral en la PC; barra inferior en el celular. */
export function Menu({ negocio, nombre, esAdmin }: Props) {
  const actual = usePathname();
  // Se recuerda dónde se abrió: al cambiar de pantalla queda cerrado.
  const [abiertoEn, setAbiertoEn] = useState<string | null>(null);
  const abierto = abiertoEn === actual;
  const visibles = enlaces.filter((e) => esAdmin || !e.soloAdmin);
  const resto = visibles.slice(EN_LA_BARRA);
  const enElResto = resto.some((e) => esActual(e.ruta, actual));

  useLayoutEffect(() => () => setAbiertoEn(null), []);

  const cerrar = () => setAbiertoEn(null);

  const delLado = ({ ruta, nombre, icono }: Enlace) => (
    <Link
      key={ruta}
      href={ruta}
      onClick={cerrar}
      aria-current={esActual(ruta, actual) ? "page" : undefined}
      className="flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium text-nav-tinta hover:bg-nav-linea aria-[current=page]:bg-marca aria-[current=page]:font-semibold aria-[current=page]:text-sobre-marca"
    >
      <Icono nombre={icono} />
      {nombre}
    </Link>
  );

  const pie = (
    <div className="mt-auto flex flex-col gap-1 border-t border-nav-linea px-3 pt-4">
      <p className="font-semibold break-words text-white">{negocio}</p>
      <p className="text-sm break-words text-nav-apagado">
        {nombre} · {esAdmin ? "Administrador" : "Vendedor"}
      </p>
      <div className="flex items-center justify-between gap-3">
        <Link href="/cuenta" onClick={cerrar} className="py-2 text-sm underline">
          Mi cuenta
        </Link>
        <BotonSalir className="h-11 rounded-lg px-2 text-sm font-medium underline" />
      </div>
    </div>
  );

  const deLaBarra =
    "flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-apagado aria-[current=page]:font-bold aria-[current=page]:text-enlace";

  return (
    <>
      <nav
        aria-label="Principal"
        className="hidden w-56 shrink-0 bg-nav text-sm text-nav-tinta md:block print:hidden"
      >
        <div className="sticky top-0 flex h-dvh flex-col gap-1 overflow-y-auto px-3 py-5">
          <Marca onClick={cerrar} />
          {visibles.map(delLado)}
          {pie}
        </div>
      </nav>

      {abierto && (
        <div
          id="mas-opciones"
          className="fixed inset-x-0 top-0 bottom-(--barra) z-30 flex flex-col gap-1 overflow-y-auto bg-nav px-3 py-5 text-nav-tinta md:hidden print:hidden"
        >
          <Marca onClick={cerrar} />
          {resto.map(delLado)}
          {pie}
        </div>
      )}

      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-linea bg-superficie pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
      >
        {visibles.slice(0, EN_LA_BARRA).map(({ ruta, nombre, icono }) => (
          <Link
            key={ruta}
            href={ruta}
            onClick={cerrar}
            aria-current={!abierto && esActual(ruta, actual) ? "page" : undefined}
            className={deLaBarra}
          >
            <Icono nombre={icono} />
            {nombre}
          </Link>
        ))}
        <button
          type="button"
          aria-expanded={abierto}
          aria-controls="mas-opciones"
          aria-current={abierto || enElResto ? "page" : undefined}
          onClick={() => setAbiertoEn(abierto ? null : actual)}
          className={deLaBarra}
        >
          <Icono nombre="mas" />
          {abierto ? "Cerrar" : "Más"}
        </button>
      </nav>
    </>
  );
}

/** La marca lleva al inicio. */
function Marca({ onClick }: { onClick: () => void }) {
  return (
    <Link
      href="/"
      onClick={onClick}
      className="mb-2 flex min-h-11 shrink-0 items-center gap-3 self-start rounded-lg px-3"
    >
      <span
        aria-hidden="true"
        className="flex size-8 items-center justify-center rounded-lg bg-marca text-xs font-bold text-sobre-marca"
      >
        CT
      </span>
      <span className="text-base font-semibold text-white">ControlTim</span>
    </Link>
  );
}
