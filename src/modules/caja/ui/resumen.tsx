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
    <dl className="flex flex-col gap-1">
      {filas.map(([nombre, monto]) => (
        <div key={nombre} className="flex justify-between gap-3 text-sm">
          <dt>{nombre}</dt>
          <dd className="tabular-nums">{deCentavos(monto)}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-3 border-t border-foreground/15 pt-1 text-xl font-semibold">
        <dt>Debe haber</dt>
        <dd className="tabular-nums">{deCentavos(efectivoEsperado(arqueo))}</dd>
      </div>
    </dl>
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
  if (movimientos.length === 0) return <p className="text-sm opacity-70">Sin movimientos.</p>;

  return (
    <ul className="divide-y divide-foreground/15">
      {movimientos.map((m) => (
        <li key={m.id} className="flex items-start justify-between gap-3 py-2 text-sm">
          <div className="min-w-0">
            <p className="font-medium break-words">{m.motivo}</p>
            <p className="break-words opacity-70">
              {verFecha(m.creadoEn)} · {m.autor}
            </p>
          </div>
          <p className="shrink-0 font-medium tabular-nums">
            {m.tipo === "entrada" ? "+" : "-"}
            {m.monto}
          </p>
        </li>
      ))}
    </ul>
  );
}
