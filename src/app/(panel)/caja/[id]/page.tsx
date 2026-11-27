import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { listarMovimientosDeCaja, obtenerTurno } from "@/modules/caja/infrastructure/consultas";
import { verDiferencia } from "@/modules/caja/ui/diferencia";
import { ListaDeMovimientos, ResumenDeCaja } from "@/modules/caja/ui/resumen";
import { exigirAdmin } from "@/modules/usuarios/infrastructure/sesion";
import { verFecha } from "@/shared/ui/fecha";

export const metadata: Metadata = { title: "Turno de caja · ControlTim" };

async function Turno({ params }: Pick<PageProps<"/caja/[id]">, "params">) {
  const { negocioId } = await exigirAdmin();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();

  const [turno, movimientos] = await Promise.all([
    obtenerTurno(negocioId, id.data),
    listarMovimientosDeCaja(negocioId, id.data),
  ]);
  if (!turno) notFound();

  const { cerradoEn, efectivoContado, efectivoEsperado } = turno;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-medium">Turno de caja</h1>
        <p className="text-sm">
          Abrió {turno.abiertoPor} el {verFecha(turno.abiertoEn)}.
        </p>
        {cerradoEn && (
          <p className="text-sm">
            Cerró {turno.cerradoPor} el {verFecha(cerradoEn)}.
          </p>
        )}
      </header>

      <ResumenDeCaja arqueo={turno.arqueo} />

      {efectivoContado && efectivoEsperado && (
        <dl className="flex flex-col gap-1">
          <div className="flex justify-between gap-3 text-xl font-semibold">
            <dt>Contado</dt>
            <dd className="tabular-nums">{efectivoContado}</dd>
          </div>
          <div className="flex justify-between gap-3 font-medium">
            <dt>Diferencia</dt>
            <dd>{verDiferencia(efectivoContado, efectivoEsperado).texto}</dd>
          </div>
        </dl>
      )}
      {turno.notaCierre && <p className="text-sm break-words">Nota: {turno.notaCierre}</p>}

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">Entradas y salidas</h2>
        <ListaDeMovimientos movimientos={movimientos} />
      </section>
    </div>
  );
}

export default function PaginaTurno({ params }: PageProps<"/caja/[id]">) {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <Link href="/caja" className="text-sm underline">
        ← Caja
      </Link>
      <Suspense fallback={<p>Cargando…</p>}>
        <Turno params={params} />
      </Suspense>
    </div>
  );
}
