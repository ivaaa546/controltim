import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { listarVentas } from "@/modules/ventas/infrastructure/consultas";
import { verFecha } from "@/shared/ui/fecha";
import { botonPrimario, fila, lista as estiloDeLista } from "@/shared/ui/estilos";
import { Cargando, Encabezado, Insignia, SinDatos } from "@/shared/ui/pagina";

export const metadata: Metadata = { title: "Ventas · ControlTim" };

async function Ventas() {
  const quien = await exigirMiembro();
  const lista = await listarVentas(quien);

  return (
    <div className="flex flex-col gap-4">
      <Encabezado titulo={quien.rol === "admin" ? "Últimas ventas" : "Mis últimas ventas"}>
        <Link href="/ventas/nueva" className={botonPrimario}>
          + Nueva venta
        </Link>
      </Encabezado>
      {lista.length === 0 ? (
        <SinDatos>Aún no hay ventas.</SinDatos>
      ) : (
        <ul className={estiloDeLista}>
          {lista.map((v) => (
            <li key={v.id}>
              <Link
                href={`/ventas/${v.id}`}
                className={fila}
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-medium">
                    Venta #{v.numero}
                    {v.estado === "anulada" && <Insignia tono="error">Anulada</Insignia>}
                  </span>
                  <span className="block truncate text-sm text-apagado">
                    {verFecha(v.creadoEn)} · {v.vendedor}
                  </span>
                </span>
                <span
                  className={`shrink-0 font-semibold tabular-nums ${v.estado === "anulada" ? "line-through opacity-60" : ""}`}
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
    <Suspense fallback={<Cargando />}>
      <Ventas />
    </Suspense>
  );
}
