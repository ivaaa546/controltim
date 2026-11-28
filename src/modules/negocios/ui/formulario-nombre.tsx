"use client";

import { useActionState, useLayoutEffect, useState } from "react";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import { accionCambiarNombre, type ResultadoDeNombre } from "./acciones";

export function FormularioNombre({ nombre }: { nombre: string }) {
  const [estado, accion, enviando] = useActionState<ResultadoDeNombre, FormData>(
    accionCambiarNombre,
    {},
  );
  const [visible, setVisible] = useState(true);

  // El aviso de éxito no debe reaparecer al volver a la página.
  useLayoutEffect(() => () => setVisible(false), []);

  return (
    <form action={accion} onSubmit={() => setVisible(true)} className="flex flex-col gap-4">
      <p className="text-sm text-apagado">
        Se muestra en el menú y en los comprobantes, también en los de ventas anteriores.
      </p>
      <Campo
        etiqueta="Nombre del negocio"
        name="negocio"
        autoComplete="organization"
        defaultValue={estado.valor ?? nombre}
      />
      <Aviso error={visible ? estado.error : null} exito={visible && estado.correcto && "Guardado"} />
      <Boton disabled={enviando} className="sm:self-start">
        {enviando ? "Guardando…" : "Guardar nombre"}
      </Boton>
    </form>
  );
}
