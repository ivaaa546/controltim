"use client";

import { useActionState } from "react";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import { accionCrearVendedor, type Resultado } from "./acciones";

export function FormularioVendedor() {
  const [estado, accion, enviando] = useActionState<Resultado, FormData>(accionCrearVendedor, {});

  return (
    <form action={accion} className="grid gap-4 sm:grid-cols-3">
      <Campo etiqueta="Nombre" name="nombre" autoComplete="off" defaultValue={estado.valores?.nombre} />
      <Campo
        etiqueta="Correo"
        name="correo"
        type="email"
        autoComplete="off"
        defaultValue={estado.valores?.correo}
      />
      <Campo
        etiqueta="Contraseña inicial"
        name="clave"
        type="password"
        minLength={8}
        autoComplete="new-password"
      />
      <div className="flex flex-col gap-2 sm:col-span-3">
        <Aviso error={estado.error} exito={estado.correcto && "Vendedor creado"} />
        <Boton disabled={enviando} className="sm:self-start">
          {enviando ? "Creando…" : "Agregar vendedor"}
        </Boton>
      </div>
    </form>
  );
}
