"use client";

import { useState } from "react";
import { Opciones } from "../../../shared/ui/opciones";
import { verPorcentaje, type TipoDeDescuento } from "../domain/descuento";

export type ValoresDeDescuento = { tipo: TipoDeDescuento; valor: string; motivo: string };

export const sinDescuento: ValoresDeDescuento = { tipo: "porcentaje", valor: "", motivo: "" };

const tipos: Record<TipoDeDescuento, string> = { porcentaje: "Porcentaje", monto: "Monto" };

const campo =
  "h-12 w-full rounded-lg border border-foreground/25 bg-transparent px-3 text-base font-normal disabled:opacity-50 aria-invalid:border-red-600";

type Props = {
  valores: ValoresDeDescuento;
  onCambiar: (valores: ValoresDeDescuento) => void;
  problema: string | null;
  tope: number | null;
  disabled: boolean;
};

/** Rebaja sobre el total. Cerrado hasta que se pide, para no estorbar al vender. */
export function Descuento({ valores, onCambiar, problema, tope, disabled }: Props) {
  const [abierto, setAbierto] = useState(false);

  // Con algo escrito nunca se oculta: se aplicaría sin que se vea.
  if (!abierto && !valores.valor) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => setAbierto(true)}
        className="self-start py-2 text-sm font-medium underline disabled:opacity-50"
      >
        Agregar descuento
      </button>
    );
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">
        Descuento{tope !== null && ` (hasta ${verPorcentaje(tope)}%)`}
      </legend>
      <Opciones
        etiqueta="Tipo de descuento"
        opciones={tipos}
        valor={valores.tipo}
        // El número escrito cambiaría de significado: se borra.
        onElegir={(tipo) => tipo !== valores.tipo && onCambiar({ ...valores, tipo, valor: "" })}
        disabled={disabled}
      />
      <input
        value={valores.valor}
        disabled={disabled}
        onChange={(e) => onCambiar({ ...valores, valor: e.target.value })}
        inputMode="decimal"
        autoComplete="off"
        aria-label={valores.tipo === "monto" ? "Monto del descuento" : "Porcentaje de descuento"}
        aria-invalid={Boolean(problema)}
        placeholder={valores.tipo === "monto" ? "Monto, por ejemplo 5.00" : "Porcentaje, por ejemplo 10"}
        className={campo}
      />
      {problema && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {problema}
        </p>
      )}
      <input
        value={valores.motivo}
        disabled={disabled}
        onChange={(e) => onCambiar({ ...valores, motivo: e.target.value })}
        maxLength={200}
        autoComplete="off"
        aria-label="Motivo del descuento"
        placeholder="Motivo (opcional)"
        className={campo}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          onCambiar(sinDescuento);
          setAbierto(false);
        }}
        className="self-start py-2 text-sm underline disabled:opacity-50"
      >
        Quitar descuento
      </button>
    </fieldset>
  );
}
