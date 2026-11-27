"use client";

import { useActionState } from "react";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import type { Resultado } from "./acciones";

type Props = {
  accion: (anterior: Resultado, formulario: FormData) => Promise<Resultado>;
  /** Presente al editar un cliente. */
  cliente?: Record<"nombre" | "identificacionFiscal" | "telefono", string>;
};

export function FormularioCliente({ accion, cliente }: Props) {
  const [estado, enviar, enviando] = useActionState<Resultado, FormData>(accion, {});
  const valor = (campo: keyof NonNullable<Props["cliente"]>) =>
    estado.valores?.[campo] ?? cliente?.[campo] ?? "";

  return (
    <form action={enviar} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Campo etiqueta="Nombre" name="nombre" autoComplete="off" defaultValue={valor("nombre")} />
      </div>
      <Campo
        etiqueta="NIT o identificación (opcional)"
        name="identificacionFiscal"
        required={false}
        autoComplete="off"
        defaultValue={valor("identificacionFiscal")}
      />
      <Campo
        etiqueta="Teléfono (opcional)"
        name="telefono"
        type="tel"
        required={false}
        autoComplete="off"
        defaultValue={valor("telefono")}
      />
      <div className="flex flex-col gap-2 sm:col-span-2">
        <Aviso error={estado.error} exito={estado.exito ?? false} />
        <Boton disabled={enviando} className="sm:self-start">
          {enviando ? "Guardando…" : cliente ? "Guardar cambios" : "Crear cliente"}
        </Boton>
      </div>
    </form>
  );
}
