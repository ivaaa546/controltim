import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { listarVentas } from "@/modules/ventas/infrastructure/consultas";
import { verFecha } from "@/shared/ui/fecha";

export const metadata: Metadata = { title: "Ventas · ControlTim" };

async function Ventas() {
  const quien = await exigirMiembro();
  const lista = await listarVentas(quien);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-medium">
        {quien.rol === "admin" ? "Últimas ventas" : "Mis últimas ventas"}
      </h1>
      <Link
        href="/ventas/nueva"
        className="flex h-12 items-center justify-center rounded-lg bg-foreground px-4 font-medium text-background sm:self-start"
      >
        Nueva venta
      </Link>
      {lista.length === 0 ? (
        <p className="text-sm opacity-70">Aún no hay ventas.</p>
      ) : (
        <ul className="divide-y divide-foreground/15">
          {lista.map((v) => (
            <li key={v.id}>
              <Link
                href={`/ventas/${v.id}`}
                className="flex items-center justify-between gap-3 py-3 hover:bg-foreground/5"
              >
                <span className="min-w-0">
                  <span className="block font-medium">
                    Venta #{v.numero}
                    {v.estado === "anulada" && " · Anulada"}
                  </span>
                  <span className="block truncate text-sm opacity-70">
                    {verFecha(v.creadoEn)} · {v.vendedor}
                  </span>
                </span>
                <span
                  className={`shrink-0 font-medium tabular-nums ${v.estado === "anulada" ? "line-through opacity-60" : ""}`}
                >
                  {v.total}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function PaginaVentas() {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <Ventas />
    </Suspense>
  );
}
