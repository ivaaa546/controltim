"use client";

import { unstable_rethrow } from "next/navigation";
import { useLayoutEffect, useState, useTransition } from "react";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import { accionCambiarCorreo } from "./acciones";

const vacio = { correo: "", clave: "" };

export function FormularioCorreo() {
  const [campos, setCampos] = useState(vacio);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | false>(false);
  const [enviando, iniciar] = useTransition();

  // La página se conserva al navegar: la contraseña escrita no debe quedarse.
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
    value: campos[nombre],
    // `readOnly` y no `disabled`: un campo desactivado no entra en el FormData.
    readOnly: enviando,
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
        const formulario = new FormData(evento.currentTarget);
        setError(null);
        setExito(false);
        iniciar(async () => {
          try {
            const resultado = await accionCambiarCorreo(formulario);
            setError(resultado.error ?? null);
            if (resultado.error) return;
            setCampos(vacio);
            setExito(
              resultado.confirmar
                ? `Te enviamos un enlace a ${resultado.confirmar}. El correo cambia cuando lo abras.`
                : "Correo cambiado. Desde ahora ingresa con el nuevo.",
            );
          } catch (fallo) {
            unstable_rethrow(fallo);
            setError("Se perdió la conexión. Recarga la página para ver con qué correo quedaste.");
          }
        });
      }}
    >
      <Campo etiqueta="Correo nuevo" type="email" autoComplete="email" {...campo("correo")} />
      <Campo
        etiqueta="Tu contraseña actual"
        type="password"
        autoComplete="current-password"
        {...campo("clave")}
      />
      <Aviso error={error} exito={exito} />
      <Boton disabled={enviando} className="sm:self-start">
        {enviando ? "Guardando…" : "Cambiar correo"}
      </Boton>
    </form>
  );
}
