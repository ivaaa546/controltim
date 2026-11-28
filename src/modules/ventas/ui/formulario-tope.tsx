"use client";

import { useActionState, useLayoutEffect, useState } from "react";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import { accionConfigurarTope, type ResultadoDeTope } from "./acciones";

export function FormularioTope({ tope }: { tope: string }) {
  const [estado, accion, enviando] = useActionState<ResultadoDeTope, FormData>(
    accionConfigurarTope,
    {},
  );
  const [visible, setVisible] = useState(true);

  // El aviso de éxito no debe reaparecer al volver a la página.
  useLayoutEffect(() => () => setVisible(false), []);

  return (
    <form action={accion} onSubmit={() => setVisible(true)} className="flex flex-col gap-3">
      <p className="text-sm text-apagado">
        Máximo que un vendedor puede rebajar del total de una venta. Con 0 no puede dar
        descuentos. El administrador no tiene límite.
      </p>
      <div className="sm:max-w-xs">
        <Campo
          etiqueta="Descuento máximo (%)"
          name="tope"
          inputMode="decimal"
          autoComplete="off"
          defaultValue={estado.valor ?? tope}
        />
      </div>
      <Aviso error={visible ? estado.error : null} exito={visible && estado.correcto && "Guardado"} />
      <Boton disabled={enviando} className="sm:self-start">
        {enviando ? "Guardando…" : "Guardar máximo"}
      </Boton>
    </form>
  );
}
