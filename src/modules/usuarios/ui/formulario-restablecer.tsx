"use client";

import { useActionState, useLayoutEffect, useState } from "react";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import { LARGO_MINIMO } from "../domain/clave";
import { accionRestablecerClave, type Resultado } from "./acciones";

type Props = { miembroId: string; nombre: string };

function Formulario({ miembroId, nombre, cerrar }: Props & { cerrar: () => void }) {
  const [estado, accion, enviando] = useActionState<Resultado, FormData>(
    accionRestablecerClave.bind(null, miembroId),
    {},
  );

  return (
    <form action={accion} aria-label={`Contraseña de ${nombre}`} className="flex flex-col gap-3">
      {!estado.correcto && (
        <>
          <p className="text-sm">Al guardarla se cierran las sesiones abiertas de {nombre}.</p>
          <Campo
            etiqueta="Contraseña nueva"
            name="clave"
            type="password"
            minLength={LARGO_MINIMO}
            autoComplete="new-password"
            autoFocus
          />
        </>
      )}
      <Aviso
        error={estado.error}
        exito={estado.correcto && "Contraseña cambiada. Compártela en persona."}
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={cerrar}
          disabled={enviando}
          className="h-12 rounded-lg border border-foreground/25 px-4 font-medium disabled:opacity-50"
        >
          {estado.correcto ? "Cerrar" : "Cancelar"}
        </button>
        {!estado.correcto && (
          <Boton disabled={enviando}>{enviando ? "Guardando…" : "Guardar"}</Boton>
        )}
      </div>
    </form>
  );
}

/** Un botón que abre el formulario: al cerrarlo se descarta lo escrito. */
export function RestablecerClave(props: Props) {
  const [abierto, setAbierto] = useState(false);

  // La página se conserva al navegar: no debe quedar una contraseña a medio escribir.
  useLayoutEffect(() => () => setAbierto(false), []);

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="self-start py-2 text-sm font-medium underline"
      >
        Cambiar contraseña
      </button>
    );
  }
  return <Formulario {...props} cerrar={() => setAbierto(false)} />;
}
