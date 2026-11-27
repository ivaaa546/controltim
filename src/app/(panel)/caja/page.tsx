import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  listarCierres,
  listarMovimientosDeCaja,
  obtenerTurno,
  turnoAbierto,
  ultimoCierre,
} from "@/modules/caja/infrastructure/consultas";
import { verDiferencia } from "@/modules/caja/ui/diferencia";
import {
  FormularioApertura,
  FormularioCierre,
  FormularioMovimientoDeCaja,
} from "@/modules/caja/ui/formularios";
import { ListaDeMovimientos, ResumenDeCaja } from "@/modules/caja/ui/resumen";
import { exigirMiembro } from "@/modules/usuarios/infrastructure/sesion";
import { verFecha } from "@/shared/ui/fecha";

export const metadata: Metadata = { title: "Caja · ControlTim" };

async function CajaAbierta({
  negocioId,
  turno,
  esAdmin,
}: {
  negocioId: string;
  turno: NonNullable<Awaited<ReturnType<typeof turnoAbierto>>>;
  esAdmin: boolean;
}) {
  const [movimientos, totales] = await Promise.all([
    listarMovimientosDeCaja(negocioId, turno.id),
    // El vendedor cuenta sin ver cuánto debería haber.
    esAdmin ? obtenerTurno(negocioId, turno.id) : null,
  ]);

  return (
    // La clave evita que un formulario conserve datos de otro turno.
    <div key={turno.id} className="flex flex-col gap-8">
      <p className="text-sm">
        Abierta el {verFecha(turno.abiertoEn)} por {turno.abiertoPor} con {turno.fondoInicial}.
      </p>
      {totales && <ResumenDeCaja arqueo={totales.arqueo} />}

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Entrada o salida de efectivo</h2>
        <FormularioMovimientoDeCaja turnoId={turno.id} />
        <ListaDeMovimientos movimientos={movimientos} />
      </section>

      <section className="flex flex-col gap-3 border-t border-foreground/15 pt-4">
        <h2 className="font-medium">Cerrar caja</h2>
        <FormularioCierre turnoId={turno.id} />
      </section>
    </div>
  );
}

async function CajaCerrada({ negocioId }: { negocioId: string }) {
  const ultimo = await ultimoCierre(negocioId);

  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="text-sm">
        La caja está cerrada.
        {ultimo?.cerradoEn &&
          ` Último cierre: ${verFecha(ultimo.cerradoEn)} por ${ultimo.cerradoPor}, con ${ultimo.efectivoContado} contados.`}
      </p>
      <FormularioApertura />
    </div>
  );
}

async function Cierres({ negocioId }: { negocioId: string }) {
  const cierres = await listarCierres(negocioId);
  if (cierres.length === 0) return null;

  return (
    <section className="flex flex-col gap-2 border-t border-foreground/15 pt-4">
      <h2 className="font-medium">Turnos anteriores</h2>
      <ul className="divide-y divide-foreground/15">
        {cierres.map((c) => {
          const diferencia = verDiferencia(c.efectivoContado!, c.efectivoEsperado!);
          return (
            <li key={c.id}>
              <Link
                href={`/caja/${c.id}`}
                className="flex items-center justify-between gap-3 py-3 hover:bg-foreground/5"
              >
                <span className="min-w-0">
                  <span className="block font-medium">{verFecha(c.cerradoEn!)}</span>
                  <span className="block truncate text-sm opacity-70">Cerró {c.cerradoPor}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-medium tabular-nums">{c.efectivoContado}</span>
                  <span
                    className={`block text-sm ${diferencia.cuadra ? "opacity-70" : "text-red-700 dark:text-red-400"}`}
                  >
                    {diferencia.texto}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

async function Caja() {
  const { negocioId, rol } = await exigirMiembro();
  const turno = await turnoAbierto(negocioId);
  const esAdmin = rol === "admin";

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="font-medium">Caja</h1>
      {turno ? (
        <CajaAbierta negocioId={negocioId} turno={turno} esAdmin={esAdmin} />
      ) : (
        <CajaCerrada negocioId={negocioId} />
      )}
      {esAdmin && <Cierres negocioId={negocioId} />}
    </div>
  );
}

export default function PaginaCaja() {
  return (
    <Suspense fallback={<p>Cargando…</p>}>
      <Caja />
    </Suspense>
  );
}
