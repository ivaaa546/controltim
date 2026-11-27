"use client";

import { useState, useTransition } from "react";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import { ingresar } from "./cliente";

export function FormularioIngreso() {
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  return (
    <form
      method="post"
      className="flex flex-col gap-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        const datos = new FormData(evento.currentTarget);
        setError(null);
        iniciar(async () => {
          setError(await ingresar(String(datos.get("correo")), String(datos.get("clave"))));
        });
      }}
    >
      <Campo etiqueta="Correo" name="correo" type="email" autoComplete="email" />
      <Campo etiqueta="Contraseña" name="clave" type="password" autoComplete="current-password" />
      <Aviso error={error} />
      <Boton disabled={enviando}>{enviando ? "Ingresando…" : "Ingresar"}</Boton>
    </form>
  );
}
