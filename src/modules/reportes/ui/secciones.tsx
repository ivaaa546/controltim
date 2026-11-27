import type { ReactNode } from "react";
import { deCentavos } from "../../../shared/decimal";

export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2 border-t border-foreground/15 pt-4">
      <h2 className="font-medium">{titulo}</h2>
      {children}
    </section>
  );
}

/** Pares de nombre y monto; `destacado` es el total. */
export function Cifras({ filas }: { filas: { nombre: string; monto: number; destacado?: boolean }[] }) {
  return (
    <dl className="flex flex-col gap-1">
      {filas.map(({ nombre, monto, destacado }) => (
        <div
          key={nombre}
          className={`flex justify-between gap-3 ${destacado ? "text-xl font-semibold" : "text-sm"}`}
        >
          <dt>{nombre}</dt>
          <dd className="tabular-nums">{deCentavos(monto)}</dd>
        </div>
      ))}
    </dl>
  );
}
