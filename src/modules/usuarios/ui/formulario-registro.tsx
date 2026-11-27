"use client";

import { useActionState } from "react";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import { accionRegistrar, type Resultado } from "./acciones";
import { ingresar } from "./cliente";

async function registrarEIngresar(anterior: Resultado, formulario: FormData) {
  const resultado = await accionRegistrar(anterior, formulario);
  if (!resultado.correcto) return resultado;

  const error = await ingresar(String(formulario.get("correo")), String(formulario.get("clave")));
  return error ? { error: `Tu cuenta se creó. ${error}` } : resultado;
}

export function FormularioRegistro() {
  const [estado, accion, enviando] = useActionState<Resultado, FormData>(registrarEIngresar, {});

  return (
    <form action={accion} className="flex flex-col gap-4">
      <Campo
        etiqueta="Nombre del negocio"
        name="negocio"
        autoComplete="organization"
        defaultValue={estado.valores?.negocio}
      />
      <Campo
        etiqueta="Tu nombre"
        name="nombre"
        autoComplete="name"
        defaultValue={estado.valores?.nombre}
      />
      <Campo
        etiqueta="Correo"
        name="correo"
        type="email"
        autoComplete="email"
        defaultValue={estado.valores?.correo}
      />
      <Campo
        etiqueta="Contraseña (mínimo 8 caracteres)"
        name="clave"
        type="password"
        minLength={8}
        autoComplete="new-password"
      />
      <Aviso error={estado.error} />
      <Boton disabled={enviando}>{enviando ? "Creando…" : "Crear negocio"}</Boton>
    </form>
  );
}
