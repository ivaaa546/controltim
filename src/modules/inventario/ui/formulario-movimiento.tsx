"use client";

import { useActionState, useState } from "react";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import type { Resultado } from "./acciones";

type Props = {
  accion: (anterior: Resultado, formulario: FormData) => Promise<Resultado>;
};

export function FormularioMovimiento({ accion }: Props) {
  const [estado, enviar, enviando] = useActionState<Resultado, FormData>(accion, {});
  const [tipo, setTipo] = useState("entrada");
  const esAjuste = tipo === "ajuste";

  return (
    <form action={enviar} className="flex flex-col gap-4">
      {/* No usar radios: React reinicia el formulario al guardar y el modo cambiaría solo. */}
      <input type="hidden" name="tipo" value={tipo} />
      <div role="group" aria-label="Tipo de movimiento" className="grid grid-cols-2 gap-1 rounded-xl bg-resalte p-1">
        {[
          ["entrada", "Entrada"],
          ["ajuste", "Conteo físico"],
        ].map(([valor, etiqueta]) => (
          <button
            key={valor}
            type="button"
            aria-pressed={tipo === valor}
            onClick={() => setTipo(valor)}
            className="h-10 rounded-lg text-sm font-semibold aria-pressed:bg-superficie aria-pressed:shadow-sm"
          >
            {etiqueta}
          </button>
        ))}
      </div>
      <Campo
        etiqueta={esAjuste ? "Cantidad que hay en realidad" : "Cantidad que ingresa"}
        name="cantidad"
        inputMode="decimal"
        autoComplete="off"
        defaultValue={estado.valores?.cantidad}
      />
      <Campo
        etiqueta={esAjuste ? "Motivo" : "Nota (opcional)"}
        name="nota"
        required={esAjuste}
        autoComplete="off"
        defaultValue={estado.valores?.nota}
      />
      <Aviso error={estado.error} exito={estado.exito ?? false} />
      <Boton disabled={enviando} className="sm:self-start">
        {enviando ? "Guardando…" : "Registrar"}
      </Boton>
    </form>
  );
}
