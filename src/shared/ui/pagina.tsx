import Link from "next/link";
import type { ReactNode } from "react";
import { tarjeta } from "./estilos";

type PropsDeEncabezado = {
  titulo: ReactNode;
  detalle?: ReactNode;
  volver?: { href: string; texto: string };
  /** Acciones o estado, a la derecha. */
  children?: ReactNode;
};

/** Título de cada pantalla. En el celular es una franja oscura de lado a lado. */
export function Encabezado({ titulo, detalle, volver, children }: PropsDeEncabezado) {
  return (
    <header className="-mx-4 -mt-4 flex flex-wrap items-center justify-between gap-3 bg-nav px-4 py-4 text-white md:m-0 md:bg-transparent md:p-0 md:text-tinta print:m-0 print:bg-transparent print:p-0 print:text-tinta">
      <div className="flex min-w-0 flex-col">
        {volver && (
          <Link
            href={volver.href}
            className="self-start py-1 text-sm font-semibold underline-offset-4 hover:underline md:text-enlace print:hidden"
          >
            ← {volver.texto}
          </Link>
        )}
        <h1 className="text-xl font-semibold break-words md:text-2xl">{titulo}</h1>
        {detalle && (
          <p className="text-sm text-nav-apagado md:text-apagado print:text-apagado">{detalle}</p>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

const tonos = {
  neutro: "bg-resalte text-tinta",
  exito: "bg-exito-fondo text-exito",
  aviso: "bg-aviso-fondo text-aviso",
  error: "bg-error-fondo text-error",
};

export type Tono = keyof typeof tonos;

/** Estado corto: "Agotado", "Anulada", "Caja abierta"… El texto lo dice, no solo el color. */
export function Insignia({ tono, children }: { tono: Tono; children: ReactNode }) {
  return (
    <span
      className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${tonos[tono]}`}
    >
      {children}
    </span>
  );
}

/** Estado de la caja, con enlace a su pantalla. */
export function EstadoDeCaja({ abierta, desde }: { abierta: boolean; desde?: string }) {
  return (
    <Link
      href="/caja"
      className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold print:hidden ${abierta ? tonos.exito : tonos.aviso}`}
    >
      <span aria-hidden="true" className="size-2 rounded-full bg-current" />
      {abierta ? "Caja abierta" : "Caja cerrada"}
      {desde && <span className="hidden sm:inline">desde {desde}</span>}
    </Link>
  );
}

/** Aviso de una lista vacía. */
export function SinDatos({ children }: { children: ReactNode }) {
  return <p className={`${tarjeta} px-4 py-6 text-sm text-apagado`}>{children}</p>;
}

export function Cargando() {
  return <p className="text-sm text-apagado">Cargando…</p>;
}

