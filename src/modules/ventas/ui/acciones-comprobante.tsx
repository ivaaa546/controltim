"use client";
import { botonSecundario } from "../../../shared/ui/estilos";

/** Compartir abre WhatsApp con el texto listo; la persona elige a quién enviarlo. */
export function AccionesDeComprobante({ texto }: { texto: string }) {
  return (
    <div className="grid grid-cols-2 gap-2 print:hidden">
      <a
        className={botonSecundario}
        href={`https://wa.me/?text=${encodeURIComponent(texto)}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        WhatsApp
      </a>
      <button type="button" className={botonSecundario} onClick={() => window.print()}>
        Imprimir
      </button>
    </div>
  );
}
