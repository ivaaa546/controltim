"use client";

import { deCentavos } from "../../../shared/decimal";
import { botonSecundario, campo } from "../../../shared/ui/estilos";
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
              className={campo}
            />
          </label>
          <button
            type="button"
            disabled={disabled || restante(total, montos, metodo) === 0}
            onClick={() =>
              onCambiar({ ...montos, [metodo]: deCentavos(restante(total, montos, metodo)) })
            }
            aria-label={`Poner el resto en ${nombre}`}
            className={`${botonSecundario} shrink-0 text-sm`}
          >
            Resto
          </button>
        </div>
      ))}
    </fieldset>
  );
}
