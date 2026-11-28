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
import { fila, subtitulo, tarjeta } from "@/shared/ui/estilos";
import { verFecha } from "@/shared/ui/fecha";
import { Cargando, Encabezado, EstadoDeCaja } from "@/shared/ui/pagina";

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
    <div key={turno.id} className="contents">
      <div className="flex min-w-0 flex-col gap-4 lg:row-span-2">
        {totales && <ResumenDeCaja arqueo={totales.arqueo} />}

        <section className={`${tarjeta} flex flex-col gap-3 p-4`}>
          <h2 className={subtitulo}>Entrada o salida de efectivo</h2>
          <FormularioMovimientoDeCaja turnoId={turno.id} />
          <ListaDeMovimientos movimientos={movimientos} />
        </section>
      </div>

      <section className={`${tarjeta} flex min-w-0 flex-col gap-3 p-4`}>
        <h2 className={subtitulo}>Cerrar caja</h2>
        <FormularioCierre turnoId={turno.id} />
      </section>
    </div>
  );
}

async function CajaCerrada({ negocioId }: { negocioId: string }) {
  const ultimo = await ultimoCierre(negocioId);

  return (
    <section className={`${tarjeta} flex min-w-0 flex-col gap-4 p-4 lg:row-span-2`}>
      <h2 className={subtitulo}>Abrir caja</h2>
      <p role="status" className="text-sm text-apagado">
        La caja está cerrada.
        {ultimo?.cerradoEn &&
          ` Último cierre: ${verFecha(ultimo.cerradoEn)} por ${ultimo.cerradoPor}, con ${ultimo.efectivoContado} contados.`}
      </p>
      <FormularioApertura />
    </section>
  );
}

async function Cierres({ negocioId }: { negocioId: string }) {
  const cierres = await listarCierres(negocioId);
  if (cierres.length === 0) return null;

  return (
    <section className={`${tarjeta} min-w-0 overflow-hidden`}>
      <h2 className={`${subtitulo} border-b border-linea px-4 py-3`}>Turnos anteriores</h2>
      <ul className="divide-y divide-linea">
        {cierres.map((c) => {
          const diferencia = verDiferencia(c.efectivoContado!, c.efectivoEsperado!);
          return (
            <li key={c.id}>
              <Link
                href={`/caja/${c.id}`}
                className={fila}
              >
                <span className="min-w-0">
                  <span className="block font-medium">{verFecha(c.cerradoEn!)}</span>
                  <span className="block truncate text-sm text-apagado">Cerró {c.cerradoPor}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-medium tabular-nums">{c.efectivoContado}</span>
                  <span
                    className={`block text-sm font-semibold ${diferencia.cuadra ? "text-exito" : "text-error"}`}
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
    <div className="flex flex-col gap-4">
      <Encabezado
        titulo="Caja"
        detalle={
          turno &&
          `Abierta el ${verFecha(turno.abiertoEn)} por ${turno.abiertoPor} con ${turno.fondoInicial}.`
        }
      >
        <EstadoDeCaja abierta={turno !== null} />
      </Encabezado>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {turno ? (
          <CajaAbierta negocioId={negocioId} turno={turno} esAdmin={esAdmin} />
        ) : (
          <CajaCerrada negocioId={negocioId} />
        )}
        {esAdmin && <Cierres negocioId={negocioId} />}
      </div>
    </div>
  );
}

export default function PaginaCaja() {
  return (
    <Suspense fallback={<Cargando />}>
      <Caja />
    </Suspense>
  );
}
