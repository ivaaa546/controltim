import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { agruparPorCliente } from "@/modules/ventas/domain/cuenta";
import { listarPendientes } from "@/modules/ventas/infrastructure/consultas";
import { deCentavos } from "@/shared/decimal";
import { verDia } from "@/shared/ui/fecha";
import { fila, lista as estiloDeLista } from "@/shared/ui/estilos";
import { Cargando, Encabezado, SinDatos } from "@/shared/ui/pagina";

export const metadata: Metadata = { title: "Por cobrar · ControlTim" };

async function Cobros() {
  const quien = await exigirMiembro();
  const deudores = agruparPorCliente(await listarPendientes(quien));
  const total = deudores.reduce((suma, deudor) => suma + deudor.saldo, 0);

  return (
    <div className="flex flex-col gap-4">
      <Encabezado
        titulo={quien.rol === "admin" ? "Cuentas por cobrar" : "Por cobrar de mis ventas"}
      />
      <div className="flex items-baseline justify-between gap-3 rounded-2xl border border-panel-linea bg-panel p-5 text-panel-tinta">
        <p className="font-semibold">Total por cobrar</p>
        <p className="text-4xl font-bold tabular-nums">{deCentavos(total)}</p>
      </div>
      {deudores.length === 0 ? (
        <SinDatos>Nadie debe nada.</SinDatos>
      ) : (
        <ul className={estiloDeLista}>
          {deudores.map((d) => (
            <li key={d.clienteId}>
              <Link
                href={`/clientes/${d.clienteId}`}
                className={fila}
              >
                <span className="min-w-0">
                  <span className="block font-medium break-words">{d.cliente}</span>
                  <span className="block text-sm text-apagado">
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
    <Suspense fallback={<Cargando />}>
      <Cobros />
    </Suspense>
  );
}
