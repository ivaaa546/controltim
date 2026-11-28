import type { ComponentProps } from "react";
import { botonPrimario, campo } from "./estilos";

export function Campo({ etiqueta, ...resto }: ComponentProps<"input"> & { etiqueta: string }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {etiqueta}
      <input className={campo} required {...resto} />
    </label>
  );
}

export function Boton({ className = "", ...props }: ComponentProps<"button">) {
  return <button className={`${botonPrimario} ${className}`} {...props} />;
}

export function Aviso({ error, exito }: { error?: string | null; exito?: string | false }) {
  if (error) {
    return (
      <p role="alert" className="text-sm font-medium text-error">
        {error}
      </p>
    );
  }
  if (exito) {
    return (
      <p role="status" className="text-sm font-medium text-exito">
        {exito}
      </p>
    );
  }
  return null;
}
