import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { listarMovimientosDeCaja, obtenerTurno } from "@/modules/caja/infrastructure/consultas";
import { verDiferencia } from "@/modules/caja/ui/diferencia";
import { ListaDeMovimientos, ResumenDeCaja } from "@/modules/caja/ui/resumen";
import { exigirAdmin } from "@/modules/usuarios/infrastructure/sesion";
import { verFecha } from "@/shared/ui/fecha";
import { subtitulo, tarjeta } from "@/shared/ui/estilos";
import { Cargando, Encabezado } from "@/shared/ui/pagina";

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
    <div className="flex flex-col gap-4">
      <header className="text-sm text-apagado">
        <p>
          Abrió {turno.abiertoPor} el {verFecha(turno.abiertoEn)}.
        </p>
        {cerradoEn && (
          <p>
            Cerró {turno.cerradoPor} el {verFecha(cerradoEn)}.
          </p>
        )}
      </header>

      <ResumenDeCaja arqueo={turno.arqueo} />

      {efectivoContado && efectivoEsperado && (
        <dl className={`${tarjeta} flex flex-col gap-1 p-4`}>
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

      <section className={`${tarjeta} flex flex-col gap-2 p-4`}>
        <h2 className={subtitulo}>Entradas y salidas</h2>
        <ListaDeMovimientos movimientos={movimientos} />
      </section>
    </div>
  );
}

export default function PaginaTurno({ params }: PageProps<"/caja/[id]">) {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <Encabezado titulo="Turno de caja" volver={{ href: "/caja", texto: "Caja" }} />
      <Suspense fallback={<Cargando />}>
        <Turno params={params} />
      </Suspense>
    </div>
  );
}
