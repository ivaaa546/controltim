"use client";
import { botonSecundario } from "../../../shared/ui/estilos";

export function BotonImprimir() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={`${botonSecundario} print:hidden`}
    >
      Imprimir
    </button>
  );
}
