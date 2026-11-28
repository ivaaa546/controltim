import { deCentavos } from "../../../shared/decimal";
import { verFecha } from "../../../shared/ui/fecha";
import { efectivoEsperado, type Arqueo, type TipoDeMovimiento } from "../domain/caja";

/** Cómo se llega al efectivo que debería haber. */
export function ResumenDeCaja({ arqueo }: { arqueo: Arqueo }) {
  const filas = [
    ["Fondo inicial", arqueo.fondo],
    ["Cobros en efectivo", arqueo.cobrado],
    ["Devoluciones", -arqueo.devuelto],
    ["Entradas", arqueo.entradas],
    ["Salidas", -arqueo.salidas],
  ] as const;

  return (
    <section
      aria-label="Efectivo que debería haber"
      className="flex flex-col gap-4 rounded-2xl border border-panel-linea bg-panel p-5 text-panel-tinta"
    >
      <dl className="flex items-baseline justify-between gap-3">
        <dt className="font-semibold">Debe haber</dt>
        <dd className="text-4xl font-bold tabular-nums">{deCentavos(efectivoEsperado(arqueo))}</dd>
      </dl>
      <dl className="grid grid-cols-2 gap-3 border-t border-panel-linea pt-4 sm:grid-cols-3">
        {filas.map(([nombre, monto]) => (
          <div key={nombre}>
            <dt className="text-xs text-panel-apagado">{nombre}</dt>
            <dd className="font-semibold tabular-nums">{deCentavos(monto)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

type Movimiento = {
  id: string;
  tipo: TipoDeMovimiento;
  monto: string;
  motivo: string;
  creadoEn: Date;
  autor: string;
};

export function ListaDeMovimientos({ movimientos }: { movimientos: Movimiento[] }) {
  if (movimientos.length === 0) return <p className="text-sm text-apagado">Sin movimientos.</p>;

  return (
    <ul className="divide-y divide-linea border-t border-linea">
      {movimientos.map((m) => (
        <li key={m.id} className="flex items-start justify-between gap-3 py-2 text-sm">
          <div className="min-w-0">
            <p className="font-medium break-words">{m.motivo}</p>
            <p className="break-words text-apagado">
              {verFecha(m.creadoEn)} · {m.autor}
            </p>
          </div>
          <p
            className={`shrink-0 font-semibold tabular-nums ${m.tipo === "entrada" ? "text-exito" : "text-error"}`}
          >
            {m.tipo === "entrada" ? "+" : "-"}
            {m.monto}
          </p>
        </li>
      ))}
    </ul>
  );
}
