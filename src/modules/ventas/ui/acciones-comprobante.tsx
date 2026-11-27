"use client";

/** Compartir abre WhatsApp con el texto listo; la persona elige a quién enviarlo. */
export function AccionesDeComprobante({ texto }: { texto: string }) {
  const estilo =
    "flex h-12 items-center justify-center rounded-lg border border-foreground/25 px-4 font-medium";

  return (
    <div className="grid grid-cols-2 gap-2 print:hidden">
      <a
        className={estilo}
        href={`https://wa.me/?text=${encodeURIComponent(texto)}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        WhatsApp
      </a>
      <button type="button" className={estilo} onClick={() => window.print()}>
        Imprimir
      </button>
    </div>
  );
}
