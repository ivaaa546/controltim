"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import { LARGO_MINIMO, problemaDeClaveNueva } from "../domain/clave";
import { elegirClave } from "./cliente";
import { enlace } from "../../../shared/ui/estilos";

/** `token` viene del enlace recibido por correo. */
export function FormularioNuevaClave({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null);
  const [cambiada, setCambiada] = useState(false);
  const [enviando, iniciar] = useTransition();

  if (cambiada) {
    return (
      <p role="status" className="text-center text-sm">
        Contraseña cambiada.{" "}
        <Link href="/ingresar" className={enlace}>
          Ingresa con la nueva
        </Link>
      </p>
    );
  }

  return (
    <form
      method="post"
      className="flex flex-col gap-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        const datos = new FormData(evento.currentTarget);
        const nueva = String(datos.get("nueva"));
        const problema = problemaDeClaveNueva(nueva, String(datos.get("repetida")));
        setError(problema);
        if (problema) return;
        iniciar(async () => {
          const fallo = await elegirClave(token, nueva);
          setError(fallo);
          setCambiada(!fallo);
        });
      }}
    >
      <Campo
        etiqueta={`Contraseña nueva (mínimo ${LARGO_MINIMO} caracteres)`}
        name="nueva"
        type="password"
        autoComplete="new-password"
      />
      <Campo
        etiqueta="Repite la contraseña nueva"
        name="repetida"
        type="password"
        autoComplete="new-password"
      />
      <Aviso error={error} />
      <Boton disabled={enviando}>{enviando ? "Guardando…" : "Guardar contraseña"}</Boton>
    </form>
  );
}
