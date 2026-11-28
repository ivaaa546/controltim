"use client";

import { useLayoutEffect, useState, useTransition } from "react";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import { pedirRecuperacion } from "./cliente";

export function FormularioRecuperar() {
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const [enviando, iniciar] = useTransition();

  // Al volver a la página se puede pedir otro enlace.
  useLayoutEffect(
    () => () => {
      setEnviado(false);
      setError(null);
    },
    [],
  );

  if (enviado) {
    return (
      <p role="status" className="text-center text-sm">
        Si hay una cuenta con ese correo, en unos minutos recibirás un enlace. Vence en 1 hora.
      </p>
    );
  }

  return (
    <form
      method="post"
      className="flex flex-col gap-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        const correo = String(new FormData(evento.currentTarget).get("correo"));
        setError(null);
        iniciar(async () => {
          const fallo = await pedirRecuperacion(correo);
          setError(fallo);
          setEnviado(!fallo);
        });
      }}
    >
      <Campo etiqueta="Correo" name="correo" type="email" autoComplete="email" />
      <Aviso error={error} />
      <Boton disabled={enviando}>{enviando ? "Enviando…" : "Enviar enlace"}</Boton>
    </form>
  );
}
