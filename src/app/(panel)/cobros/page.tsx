import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { agruparPorCliente } from "@/modules/ventas/domain/cuenta";
import { listarPendientes } from "@/modules/ventas/infrastructure/consultas";
import { deCentavos } from "@/shared/decimal";
import { verDia } from "@/shared/ui/fecha";

export const metadata: Metadata = { title: "Por cobrar · ControlTim" };

async function Cobros() {
  const quien = await exigirMiembro();
  const deudores = agruparPorCliente(await listarPendientes(quien));
  const total = deudores.reduce((suma, deudor) => suma + deudor.saldo, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="font-medium">
          {quien.rol === "admin" ? "Cuentas por cobrar" : "Por cobrar de mis ventas"}
        </h1>
        <p className="text-2xl font-semibold tabular-nums">{deCentavos(total)}</p>
      </div>
      {deudores.length === 0 ? (
        <p className="text-sm opacity-70">Nadie debe nada.</p>
      ) : (
        <ul className="divide-y divide-foreground/15">
          {deudores.map((d) => (
            <li key={d.clienteId}>
              <Link
                href={`/clientes/${d.clienteId}`}
                className="flex items-center justify-between gap-3 py-3 hover:bg-foreground/5"
              >
                <span className="min-w-0">
                  <span className="block font-medium break-words">{d.cliente}</span>
                  <span className="block text-sm opacity-70">
                    Desde {verDia(d.desde)} · {d.ventas} {d.ventas === 1 ? "venta" : "ventas"}
                  </span>
                </span>
                <span className="shrink-0 font-medium tabular-nums">{deCentavos(d.saldo)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function PaginaCobros() {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <Cobros />
    </Suspense>
  );
}
