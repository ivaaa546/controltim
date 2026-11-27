"use client";

import { useLayoutEffect, useState, useTransition } from "react";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import { LARGO_MINIMO, problemaDelCambio } from "../domain/clave";
import { cambiarClave } from "./cliente";

const vacio = { actual: "", nueva: "", repetida: "" };

export function FormularioClave({ correo }: { correo: string }) {
  const [campos, setCampos] = useState(vacio);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState(false);
  const [enviando, iniciar] = useTransition();

  // La página se conserva al navegar: las contraseñas escritas no deben quedarse.
  useLayoutEffect(
    () => () => {
      setCampos(vacio);
      setError(null);
      setExito(false);
    },
    [],
  );

  const campo = (nombre: keyof typeof vacio) => ({
    name: nombre,
    type: "password",
    value: campos[nombre],
    disabled: enviando,
    onChange: (e: { target: { value: string } }) => {
      setCampos({ ...campos, [nombre]: e.target.value });
      setError(null);
      setExito(false);
    },
  });

  return (
    <form
      method="post"
      className="flex flex-col gap-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        const problema = problemaDelCambio(campos.actual, campos.nueva, campos.repetida);
        setError(problema);
        setExito(false);
        if (problema) return;
        iniciar(async () => {
          const fallo = await cambiarClave(campos.actual, campos.nueva);
          setError(fallo);
          if (!fallo) {
            setCampos(vacio);
            setExito(true);
          }
        });
      }}
    >
      {/* Ayuda al gestor de contraseñas a saber de qué cuenta es el cambio. */}
      <input type="email" autoComplete="username" value={correo} readOnly hidden />
      <Campo etiqueta="Contraseña actual" autoComplete="current-password" {...campo("actual")} />
      <Campo
        etiqueta={`Contraseña nueva (mínimo ${LARGO_MINIMO} caracteres)`}
        autoComplete="new-password"
        {...campo("nueva")}
      />
      <Campo
        etiqueta="Repite la contraseña nueva"
        autoComplete="new-password"
        {...campo("repetida")}
      />
      <Aviso
        error={error}
        exito={exito && "Contraseña cambiada. Se cerraron tus otras sesiones."}
      />
      <Boton disabled={enviando} className="sm:self-start">
        {enviando ? "Guardando…" : "Cambiar contraseña"}
      </Boton>
    </form>
  );
}
