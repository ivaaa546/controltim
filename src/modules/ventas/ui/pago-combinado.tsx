"use client";

import { deCentavos } from "../../../shared/decimal";
import type { MetodoPago } from "../domain/venta";
import { restante, type MontosPorMetodo } from "./carrito";
import { nombreDeMetodo } from "./metodos";

type Props = {
  total: number;
  montos: MontosPorMetodo;
  onCambiar: (montos: MontosPorMetodo) => void;
  disabled: boolean;
};

/** Un monto por cada forma de pago; "Resto" completa lo que falta. */
export function PagoCombinado({ total, montos, onCambiar, disabled }: Props) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">¿Cuánto con cada forma?</legend>
      {(Object.entries(nombreDeMetodo) as [MetodoPago, string][]).map(([metodo, nombre]) => (
        <div key={metodo} className="flex items-center gap-2">
          <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
            <span className="w-28 shrink-0">{nombre}</span>
            <input
              value={montos[metodo]}
              disabled={disabled}
              onChange={(e) => onCambiar({ ...montos, [metodo]: e.target.value })}
              inputMode="decimal"
              autoComplete="off"
              className="h-12 w-full min-w-0 rounded-lg border border-foreground/25 bg-transparent px-3 text-base disabled:opacity-50"
            />
          </label>
          <button
            type="button"
            disabled={disabled || restante(total, montos, metodo) === 0}
            onClick={() =>
              onCambiar({ ...montos, [metodo]: deCentavos(restante(total, montos, metodo)) })
            }
            aria-label={`Poner el resto en ${nombre}`}
            className="h-12 shrink-0 rounded-lg border border-foreground/25 px-3 text-sm font-medium disabled:opacity-50"
          >
            Resto
          </button>
        </div>
      ))}
    </fieldset>
  );
}
