"use client";

import { useActionState, useRef } from "react";
import { Escaner } from "../../../shared/ui/escaner";
import { Aviso, Boton, Campo } from "../../../shared/ui/formulario";
import type { Resultado } from "./acciones";

type Props = {
  accion: (anterior: Resultado, formulario: FormData) => Promise<Resultado>;
  categorias: string[];
  /** Presente al editar un producto. */
  producto?: Record<string, string> & { activo: string };
};

export function FormularioProducto({ accion, categorias, producto }: Props) {
  const [estado, enviar, enviando] = useActionState<Resultado, FormData>(accion, {});
  const valor = (campo: string, porDefecto = "") =>
    estado.valores?.[campo] ?? producto?.[campo] ?? porDefecto;
  const activo = estado.valores ? estado.valores.activo === "on" : producto?.activo === "si";
  const barras = useRef<HTMLInputElement>(null);

  return (
    <form action={enviar} className="grid grid-cols-2 gap-4">
      <div className="col-span-2">
        <Campo etiqueta="Nombre" name="nombre" autoComplete="off" defaultValue={valor("nombre")} />
      </div>
      <Campo etiqueta="Código" name="codigo" autoComplete="off" defaultValue={valor("codigo")} />
      <Campo
        ref={barras}
        etiqueta="Cód. de barras (opcional)"
        name="codigoBarras"
        required={false}
        autoComplete="off"
        defaultValue={valor("codigoBarras")}
        // El lector envía Enter al terminar: no debe guardar el formulario a medias.
        onKeyDown={(evento) => evento.key === "Enter" && evento.preventDefault()}
      />
      <div className="col-span-2 flex flex-col sm:items-start">
        <Escaner
          unaVez
          onCodigo={(codigo) => {
            if (barras.current) barras.current.value = codigo;
            return `Leído: ${codigo}`;
          }}
        />
      </div>
      <Campo
        etiqueta="Categoría (opcional)"
        name="categoria"
        required={false}
        list="categorias"
        autoComplete="off"
        defaultValue={valor("categoria")}
      />
      <datalist id="categorias">
        {categorias.map((nombre) => (
          <option key={nombre} value={nombre} />
        ))}
      </datalist>
      <Campo etiqueta="Unidad" name="unidad" defaultValue={valor("unidad", "unidad")} />
      <Campo etiqueta="Costo" name="costo" inputMode="decimal" defaultValue={valor("costo")} />
      <Campo etiqueta="Precio" name="precio" inputMode="decimal" defaultValue={valor("precio")} />
      <Campo
        etiqueta="Avisar cuando queden"
        name="stockMinimo"
        inputMode="decimal"
        defaultValue={valor("stockMinimo", "0")}
      />
      {producto ? (
        <label className="flex h-12 items-center gap-2 self-end text-sm font-medium">
          <input type="checkbox" name="activo" className="size-5" defaultChecked={activo} />
          Disponible para vender
        </label>
      ) : (
        <Campo
          etiqueta="Existencias iniciales"
          name="existenciasIniciales"
          required={false}
          inputMode="decimal"
          defaultValue={valor("existenciasIniciales")}
        />
      )}
      <div className="col-span-2 flex flex-col gap-2">
        <Aviso error={estado.error} exito={estado.exito ?? false} />
        <Boton disabled={enviando} className="sm:self-start">
          {enviando ? "Guardando…" : producto ? "Guardar cambios" : "Crear producto"}
        </Boton>
      </div>
    </form>
  );
}
